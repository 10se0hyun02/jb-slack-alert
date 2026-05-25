Platform.Load("Core", "1.1.1");

/* ── 설정값 ─────────────────────────────────────────────────── */
var SLACK_WEBHOOK_URL = "https://hooks.slack.com/services/YOUR/WEBHOOK/URL";
/* ──────────────────────────────────────────────────────────── */

var errorDE = DataExtension.Init("JB_Error_Queue");
var errors  = errorDE.Rows.RetrieveAllRows();

/* 에러 없으면 종료 */
if (!errors || errors.length === 0) {
  Write("no errors");
  /* SSJS에는 return 없으므로 이후 코드는 errors.length > 0 일 때만 실행 */
} else {

  /* Slack Block Kit 메시지 구성 */
  var blocks = [
    {
      type: "header",
      text: {
        type: "plain_text",
        text: ":rotating_light: Journey Builder Custom Activity 에러 감지"
      }
    },
    { type: "divider" }
  ];

  for (var i = 0; i < errors.length; i++) {
    var e = errors[i];

    blocks.push({
      type: "section",
      fields: [
        { type: "mrkdwn", text: "*Journey*\n"    + e.JourneyName  },
        { type: "mrkdwn", text: "*Activity*\n"   + e.ActivityName },
        { type: "mrkdwn", text: "*에러 유형*\n`" + e.ErrorType + "`" },
        { type: "mrkdwn", text: "*ContactKey*\n" + e.ContactKey   },
        { type: "mrkdwn", text: "*메시지*\n"     + e.ErrorMessage },
        { type: "mrkdwn", text: "*발생 시각*\n"  + e.EventDate    }
      ]
    });
    blocks.push({ type: "divider" });
  }

  var payload = Stringify({ blocks: blocks });
  HTTP.Post(SLACK_WEBHOOK_URL, "application/json", payload);

  /* 전송 완료 후 Queue 초기화 */
  errorDE.Rows.Remove(["ErrorType"], ["HardError"]);
  errorDE.Rows.Remove(["ErrorType"], ["SoftError"]);
  errorDE.Rows.Remove(["ErrorType"], ["ScriptError"]);
  errorDE.Rows.Remove(["ErrorType"], ["Unknown"]);

}
