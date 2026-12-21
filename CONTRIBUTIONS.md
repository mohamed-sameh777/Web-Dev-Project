# Team contributions

Use this log for the CSE343 Reddit Clone submission and individual discussion. The member numbers come from the team allocation. The linked commits show work in the repository and can include integration by teammates. Each member should confirm their own entries and add their name before submission.

| Member | Work shown in the integrated repository | Evidence | Discussion topics |
| --- | --- | --- | --- |
| 1 · Auth and profile | Registration and login, JWT middleware and sessions, profile API and UI, navbar and route integration | [Authentication](https://github.com/mohamed-sameh777/Web-Dev-Project/commit/5483f84) · [Profiles](https://github.com/mohamed-sameh777/Web-Dev-Project/commit/591167b) · [Auth UI integration](https://github.com/mohamed-sameh777/Web-Dev-Project/commit/d1fc5f5) | Password hashing, bearer tokens, public profile fields, authenticated updates |
| 2 · Communities and moderation | Community schema and write routes, create modal, sidebar and community page, moderator checks and tests | [Moderator tests](https://github.com/mohamed-sameh777/Web-Dev-Project/commit/9624c51) · [Community UI](https://github.com/mohamed-sameh777/Web-Dev-Project/commit/18f8890) · [Community merge](https://github.com/mohamed-sameh777/Web-Dev-Project/commit/d885099) | Membership updates, community creator permissions, frontend identity |
| 3 · Posts and search | Post schema and CRUD, post card and forms, Post/Search Swagger, Search API and UI | [Initial posts](https://github.com/mohamed-sameh777/Web-Dev-Project/commit/d462401) · [Swagger](https://github.com/mohamed-sameh777/Web-Dev-Project/commit/0ba0d47) · [Search](https://github.com/mohamed-sameh777/Web-Dev-Project/commit/3a79e90) · [Posts/search merge](https://github.com/mohamed-sameh777/Web-Dev-Project/commit/8fff4ae) | Post ownership, validation, search queries, how a successful write refreshes the UI |
| 4 · Feeds and pagination | Global and community feeds, New and Top sorting, Load More and Swagger | [Feed implementation](https://github.com/mohamed-sameh777/Web-Dev-Project/commit/2b4132e) · [Feed PR](https://github.com/mohamed-sameh777/Web-Dev-Project/pull/5) · [Team ERD](docs/ERD.pdf) | Sort order, index choice, page boundaries, database relationships |
| 5 · Atomic voting | Vote schema, post and comment voting, switch and remove controls, concurrent voting checks | [Voting implementation](https://github.com/mohamed-sameh777/Web-Dev-Project/commit/8d0c0fa) · [Stress tests](server/scripts/voteStressTest.js) | One vote per target, score changes, transaction rollback |
| 6 · Comments and AI | Comment API, threaded discussion UI, post detail, and AI summaries | [Comment and AI endpoints](https://github.com/mohamed-sameh777/Web-Dev-Project/commit/fbcce30) · [Discussion and AI frontend](https://github.com/mohamed-sameh777/Web-Dev-Project/commit/73f9ba2) · [Detail integration](https://github.com/mohamed-sameh777/Web-Dev-Project/commit/21c3310) | Parent comment references, removed-comment handling, summary generation and caching |

## Integrated UI and live chat

| Contributor | Work merged into main | Evidence |
| --- | --- | --- |
| Adel (`adel-nou`) | Updated the home feed, navigation, sidebar, post cards, login, registration and community layout. | [PR #7](https://github.com/mohamed-sameh777/Web-Dev-Project/pull/7) |
| Hossam (`HossamEldomiri`) | Implemented private messaging, conversation history, authenticated Socket.IO events, the chat drawer and profile entry point. The drawer uses the existing user search API. | [Chat implementation](https://github.com/mohamed-sameh777/Web-Dev-Project/commit/e3a8b66) · [Follow-up](https://github.com/mohamed-sameh777/Web-Dev-Project/commit/cc838ac) · [Merge](https://github.com/mohamed-sameh777/Web-Dev-Project/commit/969a382) |

## Member 3 completion branch

This branch adds JWT-only post writes, validation, real community choices, post refresh across screens, category-specific search, and Vercel routing for direct links. It also hides deleted posts and their dependent discussions from public readers. [Posts and search fixes](https://github.com/mohamed-sameh777/Web-Dev-Project/commit/54fe0dc) are included in [PR #5](https://github.com/mohamed-sameh777/Web-Dev-Project/pull/5). [App and refresh](client/src/App.jsx) · [Post controller](server/controllers/postController.js) · [Search UI](client/src/pages/SearchResultsPage.jsx) · [Vercel configuration](client/vercel.json)
