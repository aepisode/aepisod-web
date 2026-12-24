// 같은 빌드를 새해 전후에 띄운다. 앱에는 날짜를 바꾸는 설정을 두지 않는다.
const start = Date.now();
const read = Date.now;
const offset = Date.parse(process.env.LIBRARY_TIME) - start;
Date.now = () => read() + offset;
