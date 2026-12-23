export function checkCopy(text: string) {
  return !/(천재|영재|[0-9]+위|질병|사고 예언|합격 보장|착한 아이)/u.test(text);
}
