import { checkSecrets } from "./check-secrets";

try {
  checkSecrets(process.argv.includes("--build"));
} catch {
  console.error(
    "브라우저 비밀값 검사 실패. 환경 변수와 공개 파일, 빌드 결과를 확인하세요.",
  );
  process.exitCode = 1;
}
