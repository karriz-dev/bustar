import { Button, DataNotice, Field, FlagBadge, Input, Logo, RadioCardGroup } from "@bustar/ui";
import { LogIn } from "lucide-react";
import { useState } from "react";
import { roleOptions } from "../gallery/ComponentsTrust";

/** 백오피스 로그인 — design.md 12.8(콘솔) 의 예시(D-26 · D-49). 왼쪽 브랜드 칸 + 오른쪽 역할 카드 */
export function ConsoleLogin() {
  const [role, setRole] = useState("issuer");
  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <div className="grid flex-1 grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <section
          aria-label="BUSTAR STAR Launch 발행 콘솔"
          className="flex flex-col gap-6 border-b border-line bg-surface px-6 py-6 lg:border-r lg:border-b-0 lg:px-12 lg:py-10"
        >
          <Logo size="md" tone="auto" />
          <div className="flex flex-col gap-3 lg:my-auto lg:max-w-md">
            <p className="m-0 text-2xs font-bold uppercase tracking-eyebrow text-accent-text">
              Issuer Console · Back Office
            </p>
            <p className="m-0 text-h2 font-bold tracking-tight text-fg lg:text-h1">
              STAR Launch 발행 콘솔
            </p>
            <p className="m-0 text-sm text-fg-body lg:text-md">
              발행인(SPC) · 증권사 · 신탁사 · 플랫폼 운영자(BUSTAR)가 행사 한 건을 등록부터 승인 ·
              발행 · 정산 · 공시까지 나눠 맡습니다. 돈은 신탁에 보관되고(모의), 기획사는 위탁
              운영사입니다.
            </p>
          </div>
        </section>
        <main className="flex flex-col px-6 py-8 lg:px-12">
          <form
            className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center gap-6"
            onSubmit={(e) => e.preventDefault()}
          >
            <div className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="m-0 text-h2 font-bold text-fg">백오피스 로그인</h1>
                <FlagBadge kind="virtual" label="데모 계정" />
              </div>
              <p className="m-0 text-sm text-fg-body">역할을 고르면 그 데모 계정으로 들어갑니다.</p>
            </div>
            <RadioCardGroup
              legend="역할(데모 계정)"
              options={roleOptions}
              value={role}
              onChange={setRole}
              note="가상 계정입니다. 요청(Maker)과 승인(Checker)은 다른 계정이 합니다 · 실행 권한은 서버가 확인합니다."
            />
            <Field
              label="비밀번호"
              required
              hint="데모 계정 공통 비밀번호(공개 값)를 넣어 두었습니다."
            >
              <Input type="password" defaultValue="demo-password" autoComplete="current-password" />
            </Field>
            <Button type="submit" block size="lg" iconStart={<LogIn />}>
              로그인
            </Button>
          </form>
        </main>
      </div>
      <footer>
        <DataNotice items={["화면 예시", "가상 데이터", "모의 연동", "Solana devnet"]} />
      </footer>
    </div>
  );
}
