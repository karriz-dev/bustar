//! BUSTAR Transfer Hook — 종목(Token-2022 mint)마다 화이트리스트를 두고 모든 전송을 검사한다.
//!
//! 덱 08 의 전송 1건 흐름을 이 순서로 강제한다.
//!   1. 송신자 화이트리스트   — 송신 토큰 계정 소유자의 항목이 있어야 한다
//!   2. 수신자 화이트리스트   — 수신 토큰 계정 소유자의 항목이 있어야 한다
//!   3. 수신자 한도           — 항목의 `max_balance`(0 = 한도 없음)를 전송 뒤 잔고가 넘으면 거부
//!   4. 처분제한              — 송신자 항목의 `restricted` 가 켜져 있으면 거부
//! 하나라도 걸리면 오류를 돌려주고, Token-2022 의 전송 명령 전체가 취소된다.
//!
//! 한도는 **토큰 수량(= 주식 수)** 기준이다. 원화 기준 투자한도(연간 · 누적)는 백엔드 몫이다.
//! 화이트리스트 관리(추가 · 제거 · 한도 · 처분제한)와 ExtraAccountMetaList 생성은 Config 권한자만 한다.
//! Config 는 이 프로그램의 업그레이드 권한자만 처음 만들 수 있다.

use anchor_lang::prelude::*;
use anchor_spl::token_2022::spl_token_2022::{
    extension::{transfer_hook::TransferHookAccount, BaseStateWithExtensions, StateWithExtensions},
    state::Account as SplTokenAccount,
};
use anchor_spl::token_interface::{Mint, TokenAccount};
use spl_discriminator::SplDiscriminate;
use spl_tlv_account_resolution::{
    account::ExtraAccountMeta, seeds::Seed, state::ExtraAccountMetaList,
};
use spl_transfer_hook_interface::instruction::ExecuteInstruction;

declare_id!("igLsyugv3Pf9tuijnfjMQyHNFh148ETGKrSzikkMbTa");

pub const CONFIG_SEED: &[u8] = b"config";
pub const WHITELIST_SEED: &[u8] = b"whitelist";
/// spl-transfer-hook-interface 가 정한 시드(바꾸면 Token-2022 가 계정을 못 찾는다)
pub const META_LIST_SEED: &[u8] = b"extra-account-metas";
/// Execute 에 붙는 추가 계정 수: 송신자 항목 · 수신자 항목
pub const EXTRA_ACCOUNT_COUNT: usize = 2;

#[program]
pub mod bustar_hook {
    use super::*;

    /// Config 생성 — 이 프로그램의 업그레이드 권한자만.
    pub fn initialize_config(ctx: Context<InitializeConfig>) -> Result<()> {
        let config = &mut ctx.accounts.config;
        config.authority = ctx.accounts.authority.key();
        config.bump = ctx.bumps.config;
        msg!("BUSTAR_HOOK config authority={}", config.authority);
        Ok(())
    }

    /// 종목(mint)마다 한 번 — Token-2022 가 Execute 에 붙일 추가 계정 목록을 기록한다.
    pub fn initialize_extra_account_meta_list(
        ctx: Context<InitializeExtraAccountMetaList>,
    ) -> Result<()> {
        let metas = extra_account_metas()?;
        let mut data = ctx.accounts.extra_account_meta_list.try_borrow_mut_data()?;
        ExtraAccountMetaList::init::<ExecuteInstruction>(&mut data, &metas)
            .map_err(|_| ProgramError::InvalidAccountData)?;
        msg!("BUSTAR_HOOK meta-list mint={}", ctx.accounts.mint.key());
        Ok(())
    }

    /// 화이트리스트 등록(KYC 승인). `max_balance` 0 = 한도 없음.
    pub fn add_to_whitelist(
        ctx: Context<AddToWhitelist>,
        wallet: Pubkey,
        max_balance: u64,
    ) -> Result<()> {
        let entry = &mut ctx.accounts.entry;
        entry.mint = ctx.accounts.mint.key();
        entry.wallet = wallet;
        entry.max_balance = max_balance;
        entry.restricted = false;
        entry.bump = ctx.bumps.entry;
        msg!(
            "BUSTAR_HOOK whitelist-add mint={} wallet={} max_balance={}",
            entry.mint,
            wallet,
            max_balance
        );
        Ok(())
    }

    /// 수신 한도 변경(토큰 수량). 0 = 한도 없음.
    pub fn set_limit(ctx: Context<UpdateEntry>, max_balance: u64) -> Result<()> {
        let entry = &mut ctx.accounts.entry;
        entry.max_balance = max_balance;
        msg!(
            "BUSTAR_HOOK whitelist-limit mint={} wallet={} max_balance={}",
            entry.mint,
            entry.wallet,
            max_balance
        );
        Ok(())
    }

    /// 처분제한 켜기 · 끄기(압류 · 질권 등 — 켜져 있으면 이 지갑에서 내보내는 전송을 거부).
    pub fn set_restriction(ctx: Context<UpdateEntry>, restricted: bool) -> Result<()> {
        let entry = &mut ctx.accounts.entry;
        entry.restricted = restricted;
        msg!(
            "BUSTAR_HOOK whitelist-restriction mint={} wallet={} restricted={}",
            entry.mint,
            entry.wallet,
            restricted
        );
        Ok(())
    }

    /// 화이트리스트 제거(KYC 철회). 항목 계정을 닫고 rent 를 권한자에게 돌려준다.
    pub fn remove_from_whitelist(ctx: Context<RemoveFromWhitelist>) -> Result<()> {
        msg!(
            "BUSTAR_HOOK whitelist-remove mint={} wallet={}",
            ctx.accounts.entry.mint,
            ctx.accounts.entry.wallet
        );
        Ok(())
    }

    /// spl-transfer-hook-interface Execute — Token-2022 가 전송 중에 CPI 로 부른다.
    #[instruction(discriminator = ExecuteInstruction::SPL_DISCRIMINATOR_SLICE)]
    pub fn execute(ctx: Context<Execute>, amount: u64) -> Result<()> {
        assert_is_transferring(&ctx.accounts.source_token.to_account_info())?;

        let sender = ctx.accounts.source_token.owner;
        let recipient = ctx.accounts.destination_token.owner;

        // 1. 송신자 화이트리스트
        let Some(sender_entry) = load_entry(&ctx.accounts.sender_entry)? else {
            msg!(
                "BUSTAR_HOOK_REJECT code=SENDER_NOT_WHITELISTED wallet={} amount={}",
                sender,
                amount
            );
            return err!(HookError::SenderNotWhitelisted);
        };

        // 2. 수신자 화이트리스트
        let Some(recipient_entry) = load_entry(&ctx.accounts.recipient_entry)? else {
            msg!(
                "BUSTAR_HOOK_REJECT code=RECIPIENT_NOT_WHITELISTED wallet={} amount={}",
                recipient,
                amount
            );
            return err!(HookError::RecipientNotWhitelisted);
        };

        // 3. 수신자 한도 — Token-2022 는 잔고를 옮긴 뒤 Hook 을 부르므로 지금 잔고가 전송 뒤 잔고다.
        let balance_after = ctx.accounts.destination_token.amount;
        if recipient_entry.max_balance > 0 && balance_after > recipient_entry.max_balance {
            msg!(
                "BUSTAR_HOOK_REJECT code=RECIPIENT_LIMIT_EXCEEDED wallet={} amount={} balance_after={} max_balance={}",
                recipient,
                amount,
                balance_after,
                recipient_entry.max_balance
            );
            return err!(HookError::RecipientLimitExceeded);
        }

        // 4. 처분제한
        if sender_entry.restricted {
            msg!(
                "BUSTAR_HOOK_REJECT code=SENDER_RESTRICTED wallet={} amount={}",
                sender,
                amount
            );
            return err!(HookError::SenderRestricted);
        }

        msg!(
            "BUSTAR_HOOK_PASS from={} to={} amount={}",
            sender,
            recipient,
            amount
        );
        Ok(())
    }
}

/// Execute 의 계정 순서: 0 송신 토큰 계정, 1 mint, 2 수신 토큰 계정, 3 전송 권한자, 4 메타 목록,
/// 5 송신자 항목, 6 수신자 항목. 항목 PDA = [WHITELIST_SEED, mint, 토큰 계정의 owner(데이터 32..64)].
pub fn extra_account_metas() -> Result<Vec<ExtraAccountMeta>> {
    let entry_for = |token_account_index: u8| {
        ExtraAccountMeta::new_with_seeds(
            &[
                Seed::Literal {
                    bytes: WHITELIST_SEED.to_vec(),
                },
                Seed::AccountKey { index: 1 },
                Seed::AccountData {
                    account_index: token_account_index,
                    data_index: 32,
                    length: 32,
                },
            ],
            false,
            false,
        )
        .map_err(|_| error!(HookError::InvalidExtraAccountMeta))
    };
    Ok(vec![entry_for(0)?, entry_for(2)?])
}

pub fn meta_list_size() -> Result<usize> {
    ExtraAccountMetaList::size_of(EXTRA_ACCOUNT_COUNT)
        .map_err(|_| error!(HookError::InvalidExtraAccountMeta))
}

/// Token-2022 가 전송 중에 켜는 `transferring` 표시를 확인한다 — Execute 를 직접 불러 검사를 흉내 내지 못하게.
fn assert_is_transferring(source_token: &AccountInfo) -> Result<()> {
    let data = source_token.try_borrow_data()?;
    let account = StateWithExtensions::<SplTokenAccount>::unpack(&data)
        .map_err(|_| ProgramError::InvalidAccountData)?;
    let ext = account
        .get_extension::<TransferHookAccount>()
        .map_err(|_| ProgramError::InvalidAccountData)?;
    if !bool::from(ext.transferring) {
        return err!(HookError::NotTransferring);
    }
    Ok(())
}

/// 항목 계정이 없으면(이 프로그램 소유가 아니거나 비어 있으면) None — 주소는 Accounts 의 seeds 가 확인한다.
fn load_entry(info: &UncheckedAccount) -> Result<Option<WhitelistEntry>> {
    if info.owner != &crate::ID || info.data_is_empty() {
        return Ok(None);
    }
    let data = info.try_borrow_data()?;
    let entry = WhitelistEntry::try_deserialize(&mut &data[..])?;
    Ok(Some(entry))
}

#[account]
#[derive(InitSpace)]
pub struct Config {
    pub authority: Pubkey,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct WhitelistEntry {
    pub mint: Pubkey,
    pub wallet: Pubkey,
    /// 수신 한도(토큰 수량, 전송 뒤 잔고 기준). 0 = 한도 없음.
    pub max_balance: u64,
    /// 처분제한 — 켜져 있으면 이 지갑에서 나가는 전송을 거부.
    pub restricted: bool,
    pub bump: u8,
}

#[derive(Accounts)]
pub struct InitializeConfig<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,
    #[account(
        init,
        payer = authority,
        space = 8 + Config::INIT_SPACE,
        seeds = [CONFIG_SEED],
        bump
    )]
    pub config: Account<'info, Config>,
    #[account(constraint = program.programdata_address()? == Some(program_data.key()) @ HookError::Unauthorized)]
    pub program: Program<'info, crate::program::BustarHook>,
    #[account(constraint = program_data.upgrade_authority_address == Some(authority.key()) @ HookError::Unauthorized)]
    pub program_data: Account<'info, ProgramData>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct InitializeExtraAccountMetaList<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = authority @ HookError::Unauthorized)]
    pub config: Account<'info, Config>,
    /// CHECK: ExtraAccountMetaList — 주소는 seeds 로, 내용은 이 명령이 쓴다.
    #[account(
        init,
        payer = authority,
        space = meta_list_size()?,
        seeds = [META_LIST_SEED, mint.key().as_ref()],
        bump
    )]
    pub extra_account_meta_list: UncheckedAccount<'info>,
    pub mint: InterfaceAccount<'info, Mint>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(wallet: Pubkey)]
pub struct AddToWhitelist<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = authority @ HookError::Unauthorized)]
    pub config: Account<'info, Config>,
    pub mint: InterfaceAccount<'info, Mint>,
    #[account(
        init,
        payer = authority,
        space = 8 + WhitelistEntry::INIT_SPACE,
        seeds = [WHITELIST_SEED, mint.key().as_ref(), wallet.as_ref()],
        bump
    )]
    pub entry: Account<'info, WhitelistEntry>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct UpdateEntry<'info> {
    pub authority: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = authority @ HookError::Unauthorized)]
    pub config: Account<'info, Config>,
    #[account(
        mut,
        seeds = [WHITELIST_SEED, entry.mint.as_ref(), entry.wallet.as_ref()],
        bump = entry.bump
    )]
    pub entry: Account<'info, WhitelistEntry>,
}

#[derive(Accounts)]
pub struct RemoveFromWhitelist<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = authority @ HookError::Unauthorized)]
    pub config: Account<'info, Config>,
    #[account(
        mut,
        close = authority,
        seeds = [WHITELIST_SEED, entry.mint.as_ref(), entry.wallet.as_ref()],
        bump = entry.bump
    )]
    pub entry: Account<'info, WhitelistEntry>,
}

/// 계정 순서는 spl-transfer-hook-interface 가 정한다(바꾸지 않는다).
#[derive(Accounts)]
pub struct Execute<'info> {
    #[account(token::mint = mint)]
    pub source_token: InterfaceAccount<'info, TokenAccount>,
    pub mint: InterfaceAccount<'info, Mint>,
    #[account(token::mint = mint)]
    pub destination_token: InterfaceAccount<'info, TokenAccount>,
    /// CHECK: 전송 권한자(소유자 또는 위임자) — 판단에 쓰지 않는다. 화이트리스트는 토큰 계정 소유자 기준.
    pub authority: UncheckedAccount<'info>,
    /// CHECK: ExtraAccountMetaList — 주소만 seeds 로 확인.
    #[account(seeds = [META_LIST_SEED, mint.key().as_ref()], bump)]
    pub extra_account_meta_list: UncheckedAccount<'info>,
    /// CHECK: 송신자 항목 PDA(없을 수 있음) — 주소는 seeds 로 확인, 내용은 load_entry 가 본다.
    #[account(seeds = [WHITELIST_SEED, mint.key().as_ref(), source_token.owner.as_ref()], bump)]
    pub sender_entry: UncheckedAccount<'info>,
    /// CHECK: 수신자 항목 PDA(없을 수 있음).
    #[account(seeds = [WHITELIST_SEED, mint.key().as_ref(), destination_token.owner.as_ref()], bump)]
    pub recipient_entry: UncheckedAccount<'info>,
}

#[error_code]
pub enum HookError {
    #[msg("BUSTAR: sender wallet is not on the KYC whitelist for this security")]
    SenderNotWhitelisted,
    #[msg("BUSTAR: recipient wallet is not on the KYC whitelist for this security")]
    RecipientNotWhitelisted,
    #[msg("BUSTAR: recipient holding limit exceeded")]
    RecipientLimitExceeded,
    #[msg("BUSTAR: sender holding is under a disposal restriction")]
    SenderRestricted,
    #[msg("BUSTAR: execute called outside a Token-2022 transfer")]
    NotTransferring,
    #[msg("BUSTAR: signer is not the hook authority")]
    Unauthorized,
    #[msg("BUSTAR: invalid extra account meta")]
    InvalidExtraAccountMeta,
}
