// 이미지 파일 가져오기(Vite 가 주소 글자로 바꿔 준다) — 브랜드 로고(design.md 7.5 Logo)
declare module "*.webp" {
  const src: string;
  export default src;
}
declare module "*.png" {
  const src: string;
  export default src;
}
