# JB Slack Alert

Salesforce Marketing Cloud Journey Builder의 **Custom Activity Hard Error / Soft Error**를 감지해 Slack으로 알림을 보내는 자동화 시스템입니다.

---

## 구조

```
jb-slack-alert/
├── JB_ErrorCheck.ssjs    ← MCE REST API로 에러 조회 → DE 저장
├── JB_SlackNotify.ssjs   ← DE 읽기 → Slack Webhook 전송
├── de_schema.sql         ← Data Extension 구조 정의
└── README.md
```

---

## 동작 흐름

```
[Automation Studio - 15분마다 실행]
        │
        ▼
[Step 1] JB_ErrorCheck.ssjs
  - MCE REST API 인증 (OAuth2)
  - Running 상태 Journey 목록 조회
  - Custom Activity HardError / SoftError 필터
  - JB_Error_Queue DE에 저장
        │
        ▼
[Step 2] JB_SlackNotify.ssjs
  - JB_Error_Queue 읽기
  - Slack Incoming Webhook으로 알림 전송
  - Queue DE 초기화
```

---

## 설정 방법

### 1. Installed Package 생성

MCE Setup → Installed Packages → New

- Type: **Server-to-Server**
- 권한: **Journeys Read**, **Data Extensions Read/Write**
- 발급 정보: `Client Id`, `Client Secret`, `Subdomain`

### 2. Data Extension 생성

`de_schema.sql` 파일의 구조대로 MCE Email Studio에서 DE 2개 생성:

| DE 이름 | 설명 |
|---------|------|
| `JB_Error_LastChecked` | 마지막 체크 시각 저장 |
| `JB_Error_Queue` | 감지된 에러 임시 저장 |

### 3. 스크립트 설정값 변경

**JB_ErrorCheck.ssjs:**
```javascript
var CLIENT_ID     = "발급받은 Client Id";
var CLIENT_SECRET = "발급받은 Client Secret";
var SUBDOMAIN     = "mc.xxxxxxxx";
```

**JB_SlackNotify.ssjs:**
```javascript
var SLACK_WEBHOOK_URL = "https://hooks.slack.com/services/...";
```

### 4. Automation Studio 구성

```
Automation 이름: JB_Error_SlackAlert
스케줄: 매 15분
Step 1: JB_ErrorCheck.ssjs
Step 2: JB_SlackNotify.ssjs
```

---

## Slack 알림 예시

```
🚨 Journey Builder Custom Activity 에러 감지
────────────────────────────────────────
Journey      │ Welcome_Series_v2
Activity     │ API_Enrich_Contact
에러 유형    │ HardError
ContactKey   │ ckey_00123
메시지       │ Upstream API returned 503
발생 시각    │ 2026-05-25 14:30:00
```

---

## 주의사항

- `contactHistory` 엔드포인트는 MCE 버전·권한에 따라 다를 수 있습니다. MCE REST API Explorer에서 실제 응답 구조를 먼저 확인하세요.
- Journey 수가 많을 경우 API 호출 제한(throttle) 고려 필요합니다.
- 최대 15분 지연이 발생할 수 있습니다 (스케줄 간격에 따라 조정 가능).
