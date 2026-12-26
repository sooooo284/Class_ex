# 마음보석 교실 · Supabase 설치 및 운영

Vercel 주소는 https://classex-three.vercel.app/ 입니다. 빌드 단계가 없는 HTML 앱이며 기존 공용 코드, 관리 키와 학부모용 Node 서버는 더 이상 사용하지 않습니다. 학생과 학부모도 각자 별도의 이메일 계정이 필요합니다. 이 버전은 교사 한 명당 학급 하나, 학생·학부모 계정 한 개당 자녀 한 명을 지원합니다.

## 최초 설치

1. Supabase 프로젝트 mkkqmguaeyzpjzjudbfr 에서 Authentication → URL Configuration의 Site URL을 위 Vercel 주소로 지정하고 Redirect URLs에도 같은 주소를 추가합니다. 이메일 공급자의 Confirm email을 켜고 저장하세요. 연동 점검 당시 자동 확인이 켜져 있었습니다. 이미 등록된 주소는 소유 여부를 따로 확인하세요.
2. SQL Editor에서 새 쿼리를 열고 [supabase_setup.sql](supabase_setup.sql)의 **전체 내용**을 붙여 넣고 Run을 누릅니다. 기존 테이블을 삭제하지 않습니다. 마지막 교사 등록 예시는 주석입니다. 오류가 나면 그 상태에서 운영을 중단하고 메시지를 확인하세요. gems 스키마는 Data API에 공개하지 않습니다.
3. 배포 앱을 새로고침하고 이메일과 8자 이상 비밀번호로 회원가입합니다. 받은 메일의 링크를 열고 로그인하세요. 계정 번호(UID)가 표시된 대기 화면은 정상입니다.
4. Authentication → Users에서 본인의 이메일과 UID가 일치하는지 확인합니다. 아래 두 값을 **모두 본인 정보로 바꾼 뒤** SQL Editor의 새 쿼리로 한 번 실행하세요. 학생이나 학부모에게 이 등록을 해서는 안 됩니다.

```sql
insert into gems.classes(teacher)
select id from auth.users
where id = '00000000-0000-0000-0000-000000000000'
  and email = 'teacher@example.com'
  and email_confirmed_at is not null
on conflict do nothing;
select teacher, revision from gems.classes;
```

5. 본인 UID가 결과에 나오면 앱에서 **연결 확인**을 누르세요. 학생이 없는 새 학급에 기본 도서와 상품이 준비됩니다. 사전·사후 점수의 0은 입력 전 값입니다. 학급 이름과 공동 목표를 교사 리포트·설정에서 변경하세요.
6. Storage → Buckets에서 gems-private가 비공개인지 확인합니다. SQL로 만든 버킷을 공개로 전환하지 마세요. 공개 설정 파일에는 URL과 Publishable key만 있습니다.

## 이전과 계정 연결

- 원래 사용하던 주소와 브라우저에서 교사로 로그인하세요. **교사 리포트·설정 → 기존 기기 자료 가져오기**로 이전할 수 있습니다. 자동 업로드하지 않으며 원래 localStorage는 그대로 둡니다. 다른 기기나 주소에서 만든 파일은 **백업 불러오기**를 사용하세요.
- 복원은 병합이 아닌 학급 교체입니다. 먼저 전체 JSON 백업을 다운로드하세요. 복원 전 서버 문서·연결·개인 답변·공개 자료는 backups에 보관합니다. 연결은 다시 해야 합니다. 기존 비밀번호와 공용 코드는 제외합니다. JSON과 기기 원본은 민감한 자료이므로 비공개로 보관합니다.
- 예전 family-server.mjs의 SQLite 자료는 이 기능으로 자동 이전되지 않습니다. DB를 보존하고 기존 Node 서버 공개 운영은 중단하세요. 전용 서버를 사용한 적이 없다면 해당 사항이 없습니다.
- 학생과 보호자가 각자 가입하고 이메일을 확인합니다. 실제 당사자인지 확인한 뒤 교사 리포트·설정에서 학생을 고르고 대기 화면의 UID를 입력합니다. 학생 본인 연결 또는 학부모 연결을 누릅니다. 이름이나 번호, 공용 코드만으로는 입장할 수 없습니다.
- 학생은 감정·캐릭터·구매·기부·쿠폰·사고 루틴·마음챙김·미션을 자신의 기록으로만 저장합니다. 학급 도서, 상품, 목표, 미션 제목에는 다른 학생의 개인정보를 쓰지 마세요. 보상 지급과 학급 약속 선언은 교사만 합니다.
- 학부모 화면은 교사가 **현재 내용 공개**를 눌러야 열립니다. 공개하는 개인 기록과 사진에 다른 학생 정보가 없는지 확인합니다. 변경 후 다시 공개해야 합니다. 응원은 교사와 해당 학생에게 보이며 학부모가 쓴 편지로 보석을 직접 늘릴 수 없습니다. 공개 중지와 계정 연결 해제는 별개입니다.
- 기기 간에는 로그인과 새로고침 시 최신 자료를 가져옵니다. 실시간 방송 방식은 아닙니다. 저장 중 표시가 사라질 때까지 기다리세요. 충돌하면 해당 화면에서 추가 저장을 중단합니다. 필요한 입력을 따로 보관하고 새로고침한 뒤 다시 입력하세요. 교사 화면에서는 전체 JSON 백업도 가능합니다.
- 이미지 업로드 실패 시 기존 학급 문서가 교체되지 않습니다. 미참조 파일과 이전 사진은 자동 삭제하지 않습니다. 학년 말에는 DB·Storage·내려받은 파일·기기 원본까지 함께 점검하세요.

## 데이터베이스 구조

기존 데이터 구조를 보존하려고 classes.document에 JSONB 학급 원본을 두고 같은 트랜잭션에서 검색용 행과 이력을 갱신합니다. 사진은 문서에 경로만 저장하며 앱에서 비공개 Storage로 업로드하고 권한 확인 후 다운로드합니다. 보고서는 인쇄 요청 시 원본 자료를 보관하며 PDF를 업로드하지 않습니다.

| gems 테이블 | 주요 열과 역할 |
|---|---|
| classes | teacher는 auth.users의 UID, document는 설정·목표·전체 상태, revision과 last_teacher_edit는 덮어쓰기 방지 |
| students | teacher와 sid가 복합 키, name과 details에 개인 감정·잔액·보물·쿠폰·캐릭터 경로 |
| members | account는 Auth UID, kind는 student 또는 parent, teacher와 sid는 학생 참조 |
| publications | 학생별 공개 profile, 공개 시각, 보유량 변화·선택 사진 |
| responses | 학생별 책·루틴·문항별 답변 answers |
| records | category, item_key, sid, data로 도서·선언·공동 루틴·상품·앨범·응원·미션·제출·평가 구분 |
| events | actor, sid, kind, delta, detail, created_at으로 마음 날씨·활동·보석·쿠폰·목표·응원 변동 기록 |
| donations | 학생별 amount, source, donated_at |
| reports | 학생 성장표와 학급 리포트의 report_type, content, created_at |
| backups | 교체 전 학급 문서 및 연결 자료, revision, created_at |

일반 계정은 10개 테이블을 직접 읽거나 수정할 수 없습니다. RLS를 활성화하고 직접 접근 권한을 회수했습니다. gems_load, gems_save, gems_manage는 DB에서 auth.uid()로 역할과 범위를 확인합니다. gems_file은 Storage 경로 권한을 결정합니다. DB와 비공개 버킷의 필수 보호 설정이 없으면 수업 데이터를 열지 않습니다.

## 실제 자료 이전 전 확인

가상 학생 두 명과 테스트 계정으로 먼저 확인하세요. 다른 학생의 카드·사진이 보이지 않는지, 학부모는 공개 전 대기하는지, 연결 해제 후 재접속이 차단되는지, 두 번째 기기에서 저장 결과가 보이는지 점검합니다. 화면에 이미 표시되거나 내려받은 자료는 원격으로 회수할 수 없습니다. 공동 기기에서는 반드시 로그아웃하고 브라우저 프로필을 분리하세요.

개발 테스트는 Node.js와 @electric-sql/pglite 0.3.14를 설치한 환경에서 `node supabase-test.mjs`로 실행합니다. 임시 PostgreSQL에 Auth와 Storage 구조를 모사합니다. 실제 메일 발송과 운영 버킷 파일 전송은 별도로 확인해야 합니다.
