// 창을 닫으면(브라우저 창 우측 X) 연결이 끊기고, 서버가 신호를 일정 시간 받지
// 못하면 스스로 종료한다. 일반 브라우저(개발 모드)에서는 서버가 자동 종료 모드가
// 아니므로 이 신호가 아무 영향을 주지 않는다.
(function () {
  function ping() {
    fetch("/api/heartbeat", { method: "POST", keepalive: true }).catch(function () {});
  }

  ping();
  window.setInterval(ping, 2000);
})();
