## 1. 문서 개요 및 공통 규칙

본 문서는 ONBAM(온밤) 서비스의 프론트엔드(React), 백엔드(Spring Boot), AI 서버(FastAPI) 간 API 통신 규격을 정의하기 위한 문서이다.

각 개발 담당자가 공통된 규격을 기반으로 기능을 구현할 수 있도록 API의 요청 및 응답 구조, 데이터 형식, 오류 처리 방식 등을 명시한다.

### 적용 범위

| 구분 | 호출 주체 | 수신 서버 | 주요 역할 |
|---|---|---|---|
| Backend API | Frontend | Spring Boot | 사용자 정보, 대화 기록, 수면 기록, 리포트 등 |
| AI API | Spring Boot | FastAPI | 감정 분석, AI 챗봇 응답 생성 등 |
| External API | Backend / AI Server | 외부 서비스 | LLM API 등 외부 서비스 연동 |

> 개발 과정에서 변경될 수 있음.

### 공통 API 설계 규칙
1. HTTP/HTTPS 기반 REST API 방식을 사용
2. 요청 및 응답 데이터는 기본적으로 JSON 형식을 사용
3. JSON 데이터의 문자 인코딩은 UTF-8을 사용
4. API Endpoint는 소문자 영문을 사용
5. 여러 단어로 구성된 URL 경로는 하이픈(-)을 사용
6. 리소스 이름은 가급적 복수형 명사를 사용
7. HTTP Method는 요청 목적에 맞게 구분
8. 파일 업로드 등 JSON이 적합하지 않은 경우에는 별도의 Content-Type을 명시

### Endpoint 예시
- GET /api/chat-sessions<br/>
- GET /api/chat-sessions/1/messages<br/>
- POST /api/chat-sessions<br/>
- POST /api/chat-sessions/1/messages<br/>

### JSON 필드 명명 규칙
JSON의 필드명은 **camelCase**를 사용<br/>

{<br/>
    "sessionId" : 1,<br/>
    "userMessage" : "오늘 하루가 너무 힘들었어."<br/>
}

### 인증 방식 (JWT)
로그인 API(`/api/auth/**`)를 뺀 나머지 API는 모두 **서비스 JWT**가 필요하다.

- 로그인(구글·카카오) 응답의 `accessToken`을 앱에 저장해 두고, 요청마다 헤더에 담아 보낸다.

```
Authorization: Bearer {accessToken}
```

- 유효기간: 발급 후 **7일**. 만료되면 다시 로그인해야 한다.
- 주소에 `{userId}`가 들어가는 API는 **토큰의 회원 번호와 `{userId}`가 같아야** 한다. (본인 데이터만 사용 가능)
- 로그아웃은 별도 API 없이, 앱에서 저장한 토큰을 지우는 방식으로 처리한다.

| 상황 | 응답 |
|---|---|
| 토큰이 없음 / 위조됨 / 만료됨 | 401 |
| 토큰은 정상이지만 남의 `{userId}`로 요청 | 403 |

---

## 2. 시스템 간 통신 구조

## 3. 사용자 및 인증 API

### 3-1. 구글 소셜 로그인

앱에서 구글 로그인으로 받은 **ID 토큰**을 백엔드로 보내면, 백엔드가 구글에 검증한 뒤 회원 조회(처음이면 자동 가입)와 서비스 토큰 발급을 한다.

- **POST** `/api/auth/google`
- 인증: 불필요

**Request Body**

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| idToken | string | O | 구글 로그인 후 받은 ID 토큰 |

```json
{ "idToken": "eyJhbGciOiJSUzI1NiIs..." }
```

**Response 200**

| 필드 | 타입 | 설명 |
|---|---|---|
| accessToken | string | 서비스 JWT (유효기간 7일) |
| isNewUser | boolean | true: 방금 가입한 회원 → 설문(바탐이 선택)으로 이동 / false: 기존 회원 → 홈으로 이동 |
| userId | number | 회원 번호 |
| nick | string | 닉네임. 신규 가입 시 구글 이름이 임시로 들어가며, 닉네임 화면에서 변경 |

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiJ9...",
  "isNewUser": true,
  "userId": 1003,
  "nick": "홍길동"
}
```

**오류**

| 상태 | 상황 |
|---|---|
| 400 | `idToken`이 비어 있음 |
| 401 | 구글 토큰이 유효하지 않음 / 이메일이 확인되지 않은 구글 계정 |

### 3-2. 카카오 소셜 로그인

앱에서 카카오 로그인으로 받은 **카카오 액세스 토큰**을 백엔드로 보내면, 백엔드가 카카오 서버에 확인한 뒤 회원 조회(처음이면 자동 가입)와 서비스 토큰 발급을 한다.

- **POST** `/api/auth/kakao`
- 인증: 불필요

**Request Body**

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| accessToken | string | O | 카카오 로그인 후 받은 카카오 액세스 토큰 (서비스 JWT 아님) |

```json
{ "accessToken": "카카오에서 받은 액세스 토큰" }
```

**Response 200**

구글 로그인(3-1)과 같은 형식이다.

| 필드 | 타입 | 설명 |
|---|---|---|
| accessToken | string | 서비스 JWT (유효기간 7일) |
| isNewUser | boolean | true: 방금 가입한 회원 / false: 기존 회원 |
| userId | number | 회원 번호 |
| nick | string | 닉네임. 신규 가입 시 카카오 닉네임이 임시로 들어가며, 없으면 "온밤" |

**오류**

| 상태 | 상황 |
|---|---|
| 400 | `accessToken`이 비어 있음 |
| 401 | 카카오 토큰이 유효하지 않거나 만료됨 |

## 4. 챗봇 대화 API

## 5. 감정 분석 API

## 6. 휴식 모드 API

## 7. 아침 체크인 API

## 8. 리포트 API

## 9. 공통 오류 코드

| 상태 | 의미 | 발생 상황 |
|---|---|---|
| 400 | Bad Request | 필수 값이 비어 있거나 형식이 잘못됨 |
| 401 | Unauthorized | 토큰이 없음 / 위조됨 / 만료됨 → 다시 로그인 필요 |
| 403 | Forbidden | 남의 `{userId}` 데이터에 접근 ("본인 정보만 사용할 수 있습니다.") |
