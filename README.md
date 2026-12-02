abcdnkjasnkjdankjdsdasda

# 🌙 ONBAM (온밤)

**온전히 나를 위한, 따뜻한 밤**

감정 분석과 공감형 AI 대화를 활용한 취침 전 감정 정리 및 휴식 지원 서비스

---

## 📌 프로젝트 소개

**ONBAM(온밤)**은 사용자가 취침 전 자신의 감정을 돌아보고 정리할 수 있도록 돕는 AI 기반 서비스입니다.

한국어 감정 분석 모델과 LLM 기반 공감형 챗봇을 결합하여 사용자의 감정 상태에 맞는 대화를 제공하고, 휴식 기능을 통해 편안한 취침 전 루틴 형성을 지원하는 것을 목표로 합니다.

> 본 서비스는 의료적 진단이나 치료를 목적으로 하지 않습니다.

### 주요 개발 기능

| 기능 | 설명 |
|---|---|
| 감정 분석 | KoELECTRA 기반 한국어 텍스트 감정 분류 |
| 공감형 AI 챗봇 | 사용자 감정과 대화 맥락을 고려한 응답 생성 |
| 음성 대화 | STT/TTS 기반 음성 입력 및 출력 |
| 휴식 모드 | 취침 전 휴식 콘텐츠 및 타이머 제공 |
| 아침 체크인 | 기상 후 수면 만족도 및 상태 기록 |
| 개인 리포트 | 감정 변화와 수면 만족도 시각화 |

※ 위 기능은 개발 목표이며, 구현 상태는 개발 진행에 따라 변경됩니다.

---

## 🛠 기술 스택

| 구분 | 기술 |
|---|---|
| Frontend | React, TypeScript, Vite |
| Backend | Java 21, Spring Boot 4.1.2, Spring Data JPA, Maven |
| AI Server | Python 3.11, FastAPI, Uvicorn |
| AI / NLP | PyTorch, Hugging Face Transformers, KoELECTRA, LLM API |
| Database | MySQL 8.0.26 (학원 개발 서버) |
| Collaboration | Git, GitHub |
| Development Tools | VS Code |

AI 관련 라이브러리의 세부 버전은 모델 학습 환경 확인 후 확정합니다.

---

## 📁 프로젝트 구조

```text
onbam/
├── frontend/           # React + TypeScript
├── backend/            # Spring Boot REST API
├── ai-server/          # FastAPI AI 서버
│   ├── app/
│   │   ├── __init__.py
│   │   └── main.py
│   └── requirements.txt
├── .gitignore
└── README.md
```

프로젝트 개발에 따라 각 디렉터리의 구조가 확장될 예정입니다.

---

## 🚀 개발 환경 설정

### 1. 필수 개발 환경

개발을 시작하기 전에 다음 프로그램을 설치합니다.

| 프로그램 | 권장 버전 |
|---|---|
| Git | 최신 안정 버전 |
| JDK | 21 |
| Node.js | 24.x LTS |
| Python | 3.11.x |

Maven은 프로젝트에 포함된 Maven Wrapper를 사용하므로 별도로 설치할 필요가 없습니다.

### 2. 프로젝트 Clone

Windows CMD 기준입니다.

```cmd
git clone https://github.com/deyhro/onbam.git
cd onbam
git switch develop
```

기본 개발 작업은 `develop` 브랜치를 기준으로 진행합니다.

### 3. Frontend 실행

```cmd
cd frontend
npm ci
npm run dev
```

실행 후 터미널에 표시되는 로컬 주소로 접속합니다.

### 4. Backend 실행

먼저 `backend/src/main/resources/` 경로에 `application-local.properties` 파일을 생성합니다.

```properties
spring.datasource.url=jdbc:mysql://DB_HOST:DB_PORT/DB_NAME
spring.datasource.username=DB_USERNAME
spring.datasource.password=DB_PASSWORD
```

DB 접속 정보는 팀 내부에서 별도로 공유합니다.

음성 채팅에서 Typecast TTS를 사용하려면 백엔드 실행 환경에 `TYPECAST_API_KEY`와 아래 Voice ID 환경변수를 설정합니다. Voice ID는 [Typecast API 음성 목록](https://studio.typecast.ai/developers/api/voices)에서 선택합니다. 값이 없는 캐릭터의 음성 생성 요청은 사용할 수 없습니다.

```text
TYPECAST_VOICE_DANBAM
TYPECAST_VOICE_TANBAM
TYPECAST_VOICE_KKULBAM
TYPECAST_VOICE_BYEOLBAM
```

API 키는 프론트엔드 환경변수에 넣지 않습니다. 음성 재생은 로그인한 사용자의 음성 채팅에서만 요청하며, 텍스트 채팅은 TTS를 호출하지 않습니다.

공통 `application.properties`에서 `local` 프로필이 활성화되어 있어야 합니다.

백엔드 실행:

```cmd
cd backend
mvnw.cmd spring-boot:run
```

기본 실행 포트는 `8080`입니다.

### 5. AI Server 실행

```cmd
cd ai-server

py -3.11 -m venv .venv
.venv\Scripts\activate.bat

python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload
```

AI 서버 기본 주소: `http://127.0.0.1:8000`

API 문서: `http://127.0.0.1:8000/docs`

상태 확인: `http://127.0.0.1:8000/health`

가상환경 종료:

```cmd
deactivate
```

---

## 🌿 Git 브랜치 운영 규칙

| 브랜치 | 용도 |
|---|---|
| `main` | 검증된 안정 버전 보관 |
| `develop` | 기능 통합 및 테스트 |
| `feature/*` | 개별 기능 개발 |

### 작업 흐름

**1. 최신 develop 가져오기**

```cmd
git switch develop
git pull --ff-only origin develop
```

**2. 기능 브랜치 생성**

```cmd
git switch -c feature/기능명
```

**3. 작업 완료 후 변경 사항 확인 및 커밋**

```cmd
git status
git add <변경한 파일 경로>
git commit -m "feat: 기능 설명"
```

**4. 원격 브랜치에 Push**

```cmd
git push -u origin feature/기능명
```

**5. GitHub에서 Pull Request 생성**

- Base: `develop`
- Compare: 작업한 `feature/*` 브랜치
- 코드 검토 및 테스트 후 Merge

`main`, `develop`에 직접 Push하지 않고 PR을 통해 병합하는 것을 원칙으로 합니다.

### 커밋 메시지 예시

| 유형 | 용도 |
|---|---|
| `feat` | 새로운 기능 |
| `fix` | 오류 수정 |
| `refactor` | 기능 변경 없는 코드 개선 |
| `docs` | 문서 수정 |
| `chore` | 환경 설정 및 기타 작업 |
| `test` | 테스트 코드 추가 및 수정 |

---

## 🔐 보안 및 주의사항

- DB 비밀번호와 API 키는 GitHub에 업로드하지 않습니다.
- `application-local.properties`, `.env` 등 개인 설정 파일은 Git에서 제외합니다.
- Python 가상환경 `.venv/`는 업로드하지 않습니다.
- 학습된 AI 모델 가중치와 대용량 데이터셋은 별도 저장소에서 관리합니다.
- 공용 DB의 테이블을 임의로 삭제하거나 초기화하지 않습니다.
- JPA의 `ddl-auto=create`, `create-drop`은 공용 DB에서 사용하지 않습니다.
- PR 생성 전 변경 파일과 민감정보 포함 여부를 확인합니다.

---

## 📊 개발 진행 상태

| 구분 | 상태 |
|---|---|
| Frontend 초기 환경 구성 | 완료 |
| Backend 초기 환경 구성 | 완료 |
| AI Server 초기 환경 구성 | 완료 |
| 학원 MySQL DB 연결 테스트 | 완료 |
| 감정 분석 모델 | 개발 중 |
| 공감형 AI 챗봇 | 개발 예정 |
| 서비스 기능 통합 | 개발 예정 |

---

## 👥 Team ONBAM

| 이름 | 담당 |
|---|---|
| 조계진 | PM / AI 모델 |
| 구지혜 | Frontend |
| 김해준 | AI |
| 민지선 | Frontend / UI·UX |
| 이수영 | Backend / Database |
| 정동호 | Backend / Database |

---

## 📅 프로젝트 일정

- **2026.11.04** — 기획 발표
- **2026.11.05** — 개발 시작
- **2026.12.15** — 최종 발표 예정

---

**ONBAM — 온전히 나를 위한, 따뜻한 밤**
