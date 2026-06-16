// 창이 열려 있는 동안 서버와 실시간 연결(SSE)을 유지한다. 창을 닫으면 연결이 끊겨
// 서버가 스스로 종료된다. 타이머가 아니라 연결 기반이라, 창을 다른 곳으로 옮기거나
// 최소화해도 연결이 끊기지 않아 사용 중에 서버가 꺼지는 문제가 없다.
// 개발 모드(서버가 자동 종료 모드가 아님)에서는 아무 영향이 없다.
(function () {
  if (typeof EventSource === "undefined") return;

  // EventSource는 연결이 끊기면 자동으로 재연결하므로 별도 처리는 필요 없다.
  const source = new EventSource("/api/alive");
  source.onerror = function () {};
})();
