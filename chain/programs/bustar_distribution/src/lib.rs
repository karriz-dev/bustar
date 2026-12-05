//! BUSTAR 분배 — 정산 뒤 정산액(devnet 가상 원화 토큰)을 종목 보유 비율대로 나눠 보내고, 배분 내역을 체인에 남긴다.
//!
//! 흐름(한 분배 = `Distribution` 계정 하나, 체인에 영구 기록으로 남는다):
//!   1. `open_distribution` — 정산액 전부를 원천(신탁 · treasury) 토큰 계정에서 이 분배의 금고(PDA)로 옮기고,
//!      그 순간의 종목 공급량을 기록한다. 종목 mint 의 동결 권한자(= BUSTAR 운영 권한자)만 연다.
//!   2. `snapshot` — 보유자 토큰 계정을 받아 잔고를 기록한다. 기록한 잔고 합이 공급량과 **같아지는 순간에만**
//!      봉인(Sealed)되고 지갑별 지급액 = floor(정산액 × 잔고 ÷ 공급량)을 계산한다. 합이 공급량을 넘으면 거부.
//!      → 보유자를 빠뜨리거나 두 번 넣은 스냅샷으로는 지급할 수 없다.
//!   3. `pay(index)` — 봉인된 스냅샷의 그 보유자에게 계산된 금액을 금고에서 보낸다. 한 보유자에게 한 번만.
//!      받는 계정은 스냅샷에 기록된 지갑 소유의 토큰 계정이어야 한다.
//!   4. `close_distribution` — 모두 지급했으면(또는 하나도 지급 전이면 취소로) 금고에 남은 단수(나눗셈 나머지)를
//!      원천 계정으로 돌려주고 금고를 닫는다. `Distribution` 계정은 닫지 않는다(배분 내역 기록).
//!
//! 이 프로그램은 금액을 정하지 않는다 — 정산액은 백엔드(정산 원장)가 정하고, 여기서는 비율 계산과 지급만 강제한다.
//! 스냅샷 중 전송을 체인에서 잠그지 않는다: 게이트웨이가 쓰기를 한 줄로 세우고, 보유자 10명 이하면
//! 열기 · 스냅샷이 한 트랜잭션이라 사이에 전송이 끼지 않는다.

use anchor_lang::prelude::*;
use anchor_spl::token_2022::spl_token_2022::{
    extension::StateWithExtensions, state::Account as SplTokenAccount,
};
use anchor_spl::token_interface::{
    self, CloseAccount, Mint, TokenAccount, TokenInterface, TransferChecked,
};

declare_id!("FHB8U6LFR2f4miNNZjTEveiWXpsQyY9vh4dZs9TUc1fH");

pub const DISTRIBUTION_SEED: &[u8] = b"distribution";
pub const VAULT_SEED: &[u8] = b"vault";
/// 한 분배의 보유자 상한(계정 크기 · 데모 규모). 늘리면 계정 rent 만 커진다.
pub const MAX_HOLDERS: u16 = 64;

pub const STATUS_OPEN: u8 = 0;
pub const STATUS_SEALED: u8 = 1;
pub const STATUS_CLOSED: u8 = 2;
pub const STATUS_CANCELLED: u8 = 3;

#[program]
pub mod bustar_distribution {
    use super::*;

    /// 분배 열기 — 정산액을 금고로 옮기고 공급량을 기록한다.
    pub fn open_distribution(
        ctx: Context<OpenDistribution>,
        id: u64,
        total_amount: u64,
        max_holders: u16,
    ) -> Result<()> {
        require!(total_amount > 0, DistError::ZeroAmount);
        require!(
            max_holders > 0 && max_holders <= MAX_HOLDERS,
            DistError::TooManyHolders
        );
        let supply = ctx.accounts.security_mint.supply;
        require!(supply > 0, DistError::ZeroSupply);
        let freeze_authority: Option<Pubkey> = ctx.accounts.security_mint.freeze_authority.into();
        require!(
            freeze_authority == Some(ctx.accounts.authority.key()),
            DistError::Unauthorized
        );

        token_interface::transfer_checked(
            CpiContext::new(
                ctx.accounts.token_program.key(),
                TransferChecked {
                    from: ctx.accounts.source.to_account_info(),
                    mint: ctx.accounts.payout_mint.to_account_info(),
                    to: ctx.accounts.vault.to_account_info(),
                    authority: ctx.accounts.funder.to_account_info(),
                },
            ),
            total_amount,
            ctx.accounts.payout_mint.decimals,
        )?;

        let slot = Clock::get()?.slot;
        let d = &mut ctx.accounts.distribution;
        d.authority = ctx.accounts.authority.key();
        d.security_mint = ctx.accounts.security_mint.key();
        d.payout_mint = ctx.accounts.payout_mint.key();
        d.vault = ctx.accounts.vault.key();
        d.refund_to = ctx.accounts.source.key();
        d.id = id;
        d.total_amount = total_amount;
        d.snapshot_supply = supply;
        d.recorded_balance = 0;
        d.paid_amount = 0;
        d.dust = 0;
        d.refunded = 0;
        d.created_slot = slot;
        d.sealed_slot = 0;
        d.closed_slot = 0;
        d.max_holders = max_holders;
        d.paid_count = 0;
        d.status = STATUS_OPEN;
        d.bump = ctx.bumps.distribution;
        d.vault_bump = ctx.bumps.vault;
        d.holders = Vec::new();
        msg!(
            "BUSTAR_DIST_OPEN distribution={} security={} total={} supply={} max_holders={}",
            d.key(),
            d.security_mint,
            total_amount,
            supply,
            max_holders
        );
        Ok(())
    }

    /// 보유자 스냅샷 — remaining_accounts = 종목 토큰 계정들. 잔고 0 인 계정은 건너뛴다.
    /// 기록한 잔고 합이 공급량과 같아지면 봉인하고 지급액을 계산한다.
    pub fn snapshot(ctx: Context<Snapshot>) -> Result<()> {
        let token_program = *ctx.accounts.security_mint.to_account_info().owner;
        let current_supply = ctx.accounts.security_mint.supply;
        let d = &mut ctx.accounts.distribution;
        require!(d.status == STATUS_OPEN, DistError::NotOpen);

        for acc in ctx.remaining_accounts.iter() {
            require_keys_eq!(*acc.owner, token_program, DistError::InvalidHolderAccount);
            let (owner, amount) = {
                let data = acc.try_borrow_data()?;
                let st = StateWithExtensions::<SplTokenAccount>::unpack(&data)
                    .map_err(|_| error!(DistError::InvalidHolderAccount))?;
                require_keys_eq!(st.base.mint, d.security_mint, DistError::InvalidHolderAccount);
                (st.base.owner, st.base.amount)
            };
            if amount == 0 {
                continue;
            }
            let key = acc.key();
            require!(
                !d.holders.iter().any(|h| h.token_account == key),
                DistError::DuplicateHolder
            );
            require!(
                d.holders.len() < d.max_holders as usize,
                DistError::TooManyHolders
            );
            d.recorded_balance = d
                .recorded_balance
                .checked_add(amount)
                .ok_or(DistError::MathOverflow)?;
            require!(
                d.recorded_balance <= d.snapshot_supply,
                DistError::SnapshotExceedsSupply
            );
            d.holders.push(Holder {
                wallet: owner,
                token_account: key,
                balance: amount,
                amount: 0,
                paid: false,
            });
            msg!("BUSTAR_DIST_SNAPSHOT wallet={} balance={}", owner, amount);
        }

        if d.recorded_balance == d.snapshot_supply {
            require!(current_supply == d.snapshot_supply, DistError::SupplyChanged);
            let total = d.total_amount as u128;
            let supply = d.snapshot_supply as u128;
            let mut sum: u64 = 0;
            for h in d.holders.iter_mut() {
                let a = (total * h.balance as u128 / supply) as u64;
                h.amount = a;
                sum = sum.checked_add(a).ok_or(DistError::MathOverflow)?;
            }
            d.dust = d
                .total_amount
                .checked_sub(sum)
                .ok_or(DistError::MathOverflow)?;
            d.status = STATUS_SEALED;
            d.sealed_slot = Clock::get()?.slot;
            msg!(
                "BUSTAR_DIST_SEALED holders={} supply={} total={} allocated={} dust={}",
                d.holders.len(),
                d.snapshot_supply,
                d.total_amount,
                sum,
                d.dust
            );
        } else {
            msg!(
                "BUSTAR_DIST_SNAPSHOT_PARTIAL recorded={} supply={}",
                d.recorded_balance,
                d.snapshot_supply
            );
        }
        Ok(())
    }

    /// 봉인된 스냅샷의 index 번째 보유자에게 지급(한 번만).
    pub fn pay(ctx: Context<Pay>, index: u16) -> Result<()> {
        let d = &ctx.accounts.distribution;
        require!(d.status == STATUS_SEALED, DistError::NotSealed);
        let i = index as usize;
        require!(i < d.holders.len(), DistError::InvalidIndex);
        let h = d.holders[i];
        require!(!h.paid, DistError::AlreadyPaid);
        require_keys_eq!(
            ctx.accounts.recipient.owner,
            h.wallet,
            DistError::WrongRecipient
        );

        if h.amount > 0 {
            let id_bytes = d.id.to_le_bytes();
            let bump = [d.bump];
            let seeds: &[&[u8]] = &[
                DISTRIBUTION_SEED,
                d.security_mint.as_ref(),
                &id_bytes,
                &bump,
            ];
            let signer: &[&[&[u8]]] = &[seeds];
            token_interface::transfer_checked(
                CpiContext::new_with_signer(
                    ctx.accounts.token_program.key(),
                    TransferChecked {
                        from: ctx.accounts.vault.to_account_info(),
                        mint: ctx.accounts.payout_mint.to_account_info(),
                        to: ctx.accounts.recipient.to_account_info(),
                        authority: ctx.accounts.distribution.to_account_info(),
                    },
                    signer,
                ),
                h.amount,
                ctx.accounts.payout_mint.decimals,
            )?;
        }

        let d = &mut ctx.accounts.distribution;
        d.holders[i].paid = true;
        d.paid_count = d.paid_count.checked_add(1).ok_or(DistError::MathOverflow)?;
        d.paid_amount = d
            .paid_amount
            .checked_add(h.amount)
            .ok_or(DistError::MathOverflow)?;
        msg!(
            "BUSTAR_DIST_PAY index={} wallet={} balance={} amount={} paid={}/{}",
            index,
            h.wallet,
            h.balance,
            h.amount,
            d.paid_count,
            d.holders.len()
        );
        Ok(())
    }

    /// 닫기 — 모두 지급했으면 단수를, 하나도 지급 전이면(취소) 전액을 원천 계정으로 돌려주고 금고를 닫는다.
    pub fn close_distribution(ctx: Context<CloseDistribution>) -> Result<()> {
        let d = &ctx.accounts.distribution;
        let all_paid = d.status == STATUS_SEALED && d.paid_count as usize == d.holders.len();
        let cancel = d.paid_count == 0 && (d.status == STATUS_OPEN || d.status == STATUS_SEALED);
        require!(all_paid || cancel, DistError::CannotClose);

        let remaining = ctx.accounts.vault.amount;
        let id_bytes = d.id.to_le_bytes();
        let bump = [d.bump];
        let security_mint = d.security_mint;
        let seeds: &[&[u8]] = &[DISTRIBUTION_SEED, security_mint.as_ref(), &id_bytes, &bump];
        let signer: &[&[&[u8]]] = &[seeds];
        if remaining > 0 {
            token_interface::transfer_checked(
                CpiContext::new_with_signer(
                    ctx.accounts.token_program.key(),
                    TransferChecked {
                        from: ctx.accounts.vault.to_account_info(),
                        mint: ctx.accounts.payout_mint.to_account_info(),
                        to: ctx.accounts.refund_to.to_account_info(),
                        authority: ctx.accounts.distribution.to_account_info(),
                    },
                    signer,
                ),
                remaining,
                ctx.accounts.payout_mint.decimals,
            )?;
        }
        token_interface::close_account(CpiContext::new_with_signer(
            ctx.accounts.token_program.key(),
            CloseAccount {
                account: ctx.accounts.vault.to_account_info(),
                destination: ctx.accounts.authority.to_account_info(),
                authority: ctx.accounts.distribution.to_account_info(),
            },
            signer,
        ))?;

        let d = &mut ctx.accounts.distribution;
        d.refunded = remaining;
        d.status = if all_paid { STATUS_CLOSED } else { STATUS_CANCELLED };
        d.closed_slot = Clock::get()?.slot;
        msg!(
            "BUSTAR_DIST_CLOSED status={} paid={} dust={} refunded={}",
            if all_paid { "closed" } else { "cancelled" },
            d.paid_amount,
            d.dust,
            remaining
        );
        Ok(())
    }
}

/// 보유자 한 명의 스냅샷 · 지급 기록.
#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, Debug, PartialEq, Eq)]
pub struct Holder {
    pub wallet: Pubkey,
    pub token_account: Pubkey,
    /// 스냅샷 잔고(종목 토큰 수량)
    pub balance: u64,
    /// 지급액(가상 원화 토큰 최소 단위) = floor(total_amount × balance ÷ snapshot_supply)
    pub amount: u64,
    pub paid: bool,
}

impl Holder {
    pub const SIZE: usize = 32 + 32 + 8 + 8 + 1;
}

/// 분배 한 건의 기록. 닫지 않는다(배분 내역).
#[account]
pub struct Distribution {
    pub authority: Pubkey,
    pub security_mint: Pubkey,
    pub payout_mint: Pubkey,
    pub vault: Pubkey,
    /// 정산액을 낸 원천 토큰 계정 — 단수 · 취소 환급이 여기로 간다.
    pub refund_to: Pubkey,
    pub id: u64,
    pub total_amount: u64,
    pub snapshot_supply: u64,
    pub recorded_balance: u64,
    pub paid_amount: u64,
    pub dust: u64,
    pub refunded: u64,
    pub created_slot: u64,
    pub sealed_slot: u64,
    pub closed_slot: u64,
    pub max_holders: u16,
    pub paid_count: u16,
    /// 0 open · 1 sealed · 2 closed · 3 cancelled
    pub status: u8,
    pub bump: u8,
    pub vault_bump: u8,
    pub holders: Vec<Holder>,
}

impl Distribution {
    pub const FIXED: usize = 32 * 5 + 8 * 10 + 2 * 2 + 3;
    pub fn space(max_holders: u16) -> usize {
        8 + Self::FIXED + 4 + max_holders as usize * Holder::SIZE
    }
}

#[derive(Accounts)]
#[instruction(id: u64, total_amount: u64, max_holders: u16)]
pub struct OpenDistribution<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,
    /// 원천 토큰 계정의 소유자(신탁 · treasury)
    pub funder: Signer<'info>,
    pub security_mint: InterfaceAccount<'info, Mint>,
    #[account(mint::token_program = token_program)]
    pub payout_mint: InterfaceAccount<'info, Mint>,
    #[account(
        mut,
        token::mint = payout_mint,
        token::authority = funder,
        token::token_program = token_program
    )]
    pub source: InterfaceAccount<'info, TokenAccount>,
    #[account(
        init,
        payer = authority,
        space = Distribution::space(max_holders),
        seeds = [DISTRIBUTION_SEED, security_mint.key().as_ref(), id.to_le_bytes().as_ref()],
        bump
    )]
    pub distribution: Account<'info, Distribution>,
    #[account(
        init,
        payer = authority,
        seeds = [VAULT_SEED, distribution.key().as_ref()],
        bump,
        token::mint = payout_mint,
        token::authority = distribution,
        token::token_program = token_program
    )]
    pub vault: InterfaceAccount<'info, TokenAccount>,
    pub token_program: Interface<'info, TokenInterface>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Snapshot<'info> {
    pub authority: Signer<'info>,
    #[account(mut, has_one = authority @ DistError::Unauthorized, has_one = security_mint)]
    pub distribution: Account<'info, Distribution>,
    pub security_mint: InterfaceAccount<'info, Mint>,
}

#[derive(Accounts)]
pub struct Pay<'info> {
    pub authority: Signer<'info>,
    #[account(
        mut,
        has_one = authority @ DistError::Unauthorized,
        has_one = vault,
        has_one = payout_mint
    )]
    pub distribution: Account<'info, Distribution>,
    #[account(mut, seeds = [VAULT_SEED, distribution.key().as_ref()], bump = distribution.vault_bump)]
    pub vault: InterfaceAccount<'info, TokenAccount>,
    #[account(mint::token_program = token_program)]
    pub payout_mint: InterfaceAccount<'info, Mint>,
    #[account(mut, token::mint = payout_mint, token::token_program = token_program)]
    pub recipient: InterfaceAccount<'info, TokenAccount>,
    pub token_program: Interface<'info, TokenInterface>,
}

#[derive(Accounts)]
pub struct CloseDistribution<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,
    #[account(
        mut,
        has_one = authority @ DistError::Unauthorized,
        has_one = vault,
        has_one = payout_mint,
        has_one = refund_to
    )]
    pub distribution: Account<'info, Distribution>,
    #[account(mut, seeds = [VAULT_SEED, distribution.key().as_ref()], bump = distribution.vault_bump)]
    pub vault: InterfaceAccount<'info, TokenAccount>,
    #[account(mint::token_program = token_program)]
    pub payout_mint: InterfaceAccount<'info, Mint>,
    #[account(mut, token::mint = payout_mint, token::token_program = token_program)]
    pub refund_to: InterfaceAccount<'info, TokenAccount>,
    pub token_program: Interface<'info, TokenInterface>,
}

#[error_code]
pub enum DistError {
    #[msg("BUSTAR: signer is not the security's operating authority")]
    Unauthorized,
    #[msg("BUSTAR: distribution amount must be greater than zero")]
    ZeroAmount,
    #[msg("BUSTAR: security supply is zero")]
    ZeroSupply,
    #[msg("BUSTAR: too many holders for this distribution")]
    TooManyHolders,
    #[msg("BUSTAR: distribution is not open for snapshot")]
    NotOpen,
    #[msg("BUSTAR: distribution snapshot is not sealed")]
    NotSealed,
    #[msg("BUSTAR: holder account is not a token account of this security")]
    InvalidHolderAccount,
    #[msg("BUSTAR: holder account already recorded")]
    DuplicateHolder,
    #[msg("BUSTAR: recorded balances exceed the security supply")]
    SnapshotExceedsSupply,
    #[msg("BUSTAR: security supply changed since the distribution opened")]
    SupplyChanged,
    #[msg("BUSTAR: holder index out of range")]
    InvalidIndex,
    #[msg("BUSTAR: holder already paid")]
    AlreadyPaid,
    #[msg("BUSTAR: recipient token account is not owned by the snapshot wallet")]
    WrongRecipient,
    #[msg("BUSTAR: distribution cannot be closed until every holder is paid")]
    CannotClose,
    #[msg("BUSTAR: arithmetic overflow")]
    MathOverflow,
}
