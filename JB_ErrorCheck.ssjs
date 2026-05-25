Platform.Load("Core", "1.1.1");

/* ── 설정값 (본인 환경에 맞게 수정) ─────────────────────────── */
var CLIENT_ID     = "MCE_INSTALLED_PACKAGE_CLIENT_ID";
var CLIENT_SECRET = "MCE_INSTALLED_PACKAGE_CLIENT_SECRET";
var SUBDOMAIN     = "YOUR_SUBDOMAIN"; // ex) mc.abc123
/* ──────────────────────────────────────────────────────────── */

try {

  /* 1. OAuth2 인증 */
  var authUrl = "https://" + SUBDOMAIN + ".auth.marketingcloudapis.com/v2/token";
  var authBody = Stringify({
    grant_type:    "client_credentials",
    client_id:     CLIENT_ID,
    client_secret: CLIENT_SECRET
  });
  var authResp    = HTTP.Post(authUrl, "application/json", authBody);
  var accessToken = Platform.Function.ParseJSON(authResp.Response[0]).access_token;

  if (!accessToken) {
    throw new Error("Auth failed: " + authResp.Response[0]);
  }

  /* 2. 마지막 체크 시각 조회 */
  var lastCheckDE = DataExtension.Init("JB_Error_LastChecked");
  var lastChecked = lastCheckDE.Rows.Lookup(["CheckKey"], ["MAIN"]);

  var sinceDate;
  if (lastChecked.length > 0 && lastChecked[0].LastCheckedDate) {
    sinceDate = lastChecked[0].LastCheckedDate;
  } else {
    // 첫 실행: 15분 전부터 체크
    sinceDate = Platform.Function.SystemDateToLocalDate(
      Platform.Function.DateAdd(Now(), -15, "MI")
    );
  }

  /* 3. Running 상태 Journey 목록 조회 */
  var baseUrl = "https://" + SUBDOMAIN + ".rest.marketingcloudapis.com";
  var headers  = ["Authorization", "Bearer " + accessToken];

  var journeysResp = HTTP.Get(
    baseUrl + "/interaction/v1/interactions?status=Running&extras=activities",
    headers
  );
  var journeyData = Platform.Function.ParseJSON(journeysResp.Content);
  var journeys    = journeyData.items || [];

  /* 4. Queue DE 초기화 */
  var errorDE = DataExtension.Init("JB_Error_Queue");
  errorDE.Rows.Remove(["ErrorType"], ["HardError"]);
  errorDE.Rows.Remove(["ErrorType"], ["SoftError"]);

  /* 5. Journey별 Contact 에러 조회 */
  for (var i = 0; i < journeys.length; i++) {
    var jKey  = journeys[i].key;
    var jName = journeys[i].name;

    /*
     * NOTE: contactHistory 엔드포인트는 MCE 버전·권한에 따라 파라미터가 다를 수 있음.
     * MCE REST API Explorer에서 응답 구조를 먼저 확인할 것.
     */
    var histUrl = baseUrl
      + "/interaction/v1/interactions/" + jKey
      + "/contactHistory?statusFilter=HardError,SoftError"
      + "&updatedAfter=" + sinceDate;

    var histResp = HTTP.Get(histUrl, headers);
    var contacts = (Platform.Function.ParseJSON(histResp.Content).items) || [];

    for (var j = 0; j < contacts.length; j++) {
      var c = contacts[j];

      // Custom Activity 에러만 필터
      if (c.activityType && c.activityType.toUpperCase().indexOf("CUSTOM") < 0) {
        continue;
      }

      errorDE.Rows.Add({
        JourneyName:  jName,
        ActivityName: c.activityName   || "",
        ContactKey:   c.contactKey     || "",
        ErrorType:    c.status         || "Unknown",
        ErrorMessage: c.errorMessage   || "",
        EventDate:    c.eventDate      || ""
      });
    }
  }

  /* 6. 마지막 체크 시각 갱신 */
  lastCheckDE.Rows.Remove(["CheckKey"], ["MAIN"]);
  lastCheckDE.Rows.Add({
    CheckKey:        "MAIN",
    LastCheckedDate: Now()
  });

} catch (e) {
  /* 스크립트 오류 발생 시 Queue DE에 기록 → Slack으로 전달됨 */
  var sysDE = DataExtension.Init("JB_Error_Queue");
  sysDE.Rows.Add({
    JourneyName:  "SYSTEM",
    ActivityName: "JB_ErrorCheck.ssjs",
    ContactKey:   "",
    ErrorType:    "ScriptError",
    ErrorMessage: e.message || String(e),
    EventDate:    Now()
  });
}
