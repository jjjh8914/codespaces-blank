const STORAGE_KEY = "odap-on-notes-v1";
const ACTIVITY_KEY = "odap-on-activity-v1";

const seedNotes = [
  {
    id: "seed-1",
    exam: "정보처리기사",
    subject: "데이터베이스",
    question: "트랜잭션의 원자성(Atomicity)은 무엇을 의미하는가?",
    answer: "트랜잭션의 모든 연산이 모두 수행되거나 모두 수행되지 않아야 한다.",
    note: "All or Nothing 원칙. 중간 상태가 남으면 안 된다.",
    difficulty: "보통",
    wrongCount: 2,
    createdAt: Date.now() - 86400000 * 2,
    lastReviewedAt: null,
    nextReviewAt: Date.now() - 1000,
    reviewCount: 0,
    correctCount: 0,
  },
  {
    id: "seed-2",
    exam: "정보처리기사",
    subject: "소프트웨어 설계",
    question: "응집도(Cohesion)가 높은 모듈의 특징은?",
    answer: "모듈 내부의 요소들이 하나의 명확한 기능을 수행한다.",
    note: "응집도는 높을수록, 결합도는 낮을수록 좋다.",
    difficulty: "어려움",
    wrongCount: 3,
    createdAt: Date.now() - 86400000 * 5,
    lastReviewedAt: null,
    nextReviewAt: Date.now() - 1000,
    reviewCount: 0,
    correctCount: 0,
  },
  {
    id: "seed-3",
    exam: "컴퓨터활용능력 1급",
    subject: "스프레드시트",
    question: "절대 참조를 나타내는 기호는?",
    answer: "$",
    note: "행과 열 모두 고정할 때는 $A$1 형태를 사용한다.",
    difficulty: "쉬움",
    wrongCount: 1,
    createdAt: Date.now() - 86400000 * 1,
    lastReviewedAt: null,
    nextReviewAt: Date.now() + 86400000 * 2,
    reviewCount: 0,
    correctCount: 0,
  },
];

let notes = loadNotes();
let activity = loadActivity();
let currentView = "dashboard";
let reviewQueue = [];
let reviewIndex = 0;
let reviewCompleted = 0;
let reviewCorrect = 0;
let sortNewest = true;

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

function loadNotes() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(saved) ? saved : seedNotes;
  } catch {
    return seedNotes;
  }
}

function loadActivity() {
  try {
    const saved = JSON.parse(localStorage.getItem(ACTIVITY_KEY));
    return saved && Array.isArray(saved.days) ? saved : { days: [], reviews: 0, correct: 0 };
  } catch {
    return { days: [], reviews: 0, correct: 0 };
  }
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
  localStorage.setItem(ACTIVITY_KEY, JSON.stringify(activity));
}

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;",
  }[char]));
}

function formatDate(timestamp) {
  const date = new Date(timestamp);
  const today = new Date();
  const diff = Math.floor((today.setHours(0, 0, 0, 0) - date.setHours(0, 0, 0, 0)) / 86400000);
  if (diff === 0) return "오늘";
  if (diff === 1) return "어제";
  return `${date.getMonth() + 1}월 ${date.getDate()}일`;
}

function isDue(note) {
  return note.nextReviewAt <= Date.now();
}

function isMastered(note) {
  return note.reviewCount >= 3 && note.correctCount / note.reviewCount >= 0.75;
}

function getDueNotes() {
  return notes.filter(isDue);
}

function getAccuracy() {
  const total = notes.reduce((sum, note) => sum + (note.reviewCount || 0), 0);
  const correct = notes.reduce((sum, note) => sum + (note.correctCount || 0), 0);
  return total ? Math.round((correct / total) * 100) : 0;
}

function getStreak() {
  const days = new Set(activity.days);
  let streak = 0;
  const cursor = new Date();
  while (days.has(cursor.toISOString().slice(0, 10))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function updateDashboard() {
  const due = getDueNotes();
  const total = notes.length;
  const accuracy = getAccuracy();
  const streak = getStreak();

  $("#total-stat").textContent = total;
  $("#due-stat").textContent = due.length;
  $("#accuracy-stat").textContent = `${accuracy}%`;
  $("#study-stat").textContent = `${streak}일`;
  $("#streak-days").textContent = `${streak}일 연속`;
  $("#hero-due").textContent = `${due.length}문제`;
  $("#hero-progress").style.width = total ? `${Math.min(100, ((total - due.length) / total) * 100)}%` : "0";
  $("#hero-progress-label").textContent = due.length ? "복습 대기 중" : "오늘 복습 완료";
  $("#notes-count").textContent = total;
  $("#due-count").textContent = due.length;

  const recent = [...notes].sort((a, b) => b.createdAt - a.createdAt).slice(0, 3);
  $("#recent-grid").innerHTML = recent.length
    ? recent.map(noteCardHTML).join("")
    : `<div class="empty-state" style="grid-column:1/-1"><div>＋</div><h3>첫 오답을 등록해보세요</h3></div>`;
}

function noteCardHTML(note) {
  const due = isDue(note);
  const mastered = isMastered(note);
  const status = mastered ? '<span class="mastered-tag">완료</span>' : due ? '<span class="due-tag">복습 필요</span>' : '<span>복습 예정</span>';
  return `
    <article class="note-card" data-id="${escapeHTML(note.id)}">
      <div class="note-card-top">
        <span class="subject-pill">${escapeHTML(note.subject)}</span>
        <span class="difficulty">${escapeHTML(note.difficulty)}</span>
      </div>
      <h3>${escapeHTML(note.question)}</h3>
      <p>${escapeHTML(note.note || `정답: ${note.answer}`)}</p>
      <div class="note-card-footer">
        <span>${status} · ${formatDate(note.createdAt)}</span>
        <div class="card-actions">
          <button data-action="edit" aria-label="수정">✎</button>
          <button data-action="delete" aria-label="삭제">⌫</button>
        </div>
      </div>
    </article>`;
}

function updateNotes() {
  const query = $("#search-input").value.trim().toLowerCase();
  const subject = $("#subject-filter").value;
  const status = $("#status-filter").value;
  let filtered = notes.filter((note) => {
    const haystack = `${note.exam} ${note.subject} ${note.question} ${note.answer} ${note.note}`.toLowerCase();
    return (!query || haystack.includes(query))
      && (!subject || note.subject === subject)
      && (!status || (status === "due" ? isDue(note) : isMastered(note)));
  });
  filtered = filtered.sort((a, b) => sortNewest ? b.createdAt - a.createdAt : a.createdAt - b.createdAt);

  const subjects = [...new Set(notes.map((note) => note.subject))].sort();
  const currentSubject = $("#subject-filter").value;
  $("#subject-filter").innerHTML = '<option value="">전체 과목</option>' +
    subjects.map((item) => `<option value="${escapeHTML(item)}">${escapeHTML(item)}</option>`).join("");
  $("#subject-filter").value = subjects.includes(currentSubject) ? currentSubject : "";

  $("#notes-result-count").textContent = `${filtered.length}개의 오답`;
  $("#notes-grid").innerHTML = filtered.map(noteCardHTML).join("");
  $("#notes-grid").hidden = filtered.length === 0;
  $("#notes-empty").hidden = filtered.length !== 0;
}

function switchView(view) {
  currentView = view;
  $$(".view").forEach((element) => element.classList.toggle("active", element.id === `${view}-view`));
  $$(".nav-item").forEach((element) => element.classList.toggle("active", element.dataset.view === view));
  const titles = { dashboard: "오늘의 학습", notes: "오답노트", review: "복습하기" };
  $("#page-title").textContent = titles[view];
  $("#add-note-button").hidden = view === "review";
  $(".sidebar").classList.remove("open");
  if (view === "notes") updateNotes();
  if (view === "review") startReview();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openModal(note = null) {
  $("#note-form").reset();
  $("#note-id").value = note?.id || "";
  $("#exam-input").value = note?.exam || "";
  $("#subject-input").value = note?.subject || "";
  $("#question-input").value = note?.question || "";
  $("#answer-input").value = note?.answer || "";
  $("#difficulty-input").value = note?.difficulty || "보통";
  $("#note-input").value = note?.note || "";
  $("#modal-title").textContent = note ? "오답 수정하기" : "틀린 문제 기록하기";
  $("#note-modal").hidden = false;
  $("#question-input").focus();
}

function closeModal() {
  $("#note-modal").hidden = true;
}

function saveNote(event) {
  event.preventDefault();
  const id = $("#note-id").value;
  const existing = notes.find((note) => note.id === id);
  const data = {
    id: id || `note-${Date.now()}`,
    exam: $("#exam-input").value.trim(),
    subject: $("#subject-input").value.trim(),
    question: $("#question-input").value.trim(),
    answer: $("#answer-input").value.trim(),
    difficulty: $("#difficulty-input").value,
    note: $("#note-input").value.trim(),
    wrongCount: existing?.wrongCount || 1,
    createdAt: existing?.createdAt || Date.now(),
    lastReviewedAt: existing?.lastReviewedAt || null,
    nextReviewAt: existing?.nextReviewAt || Date.now(),
    reviewCount: existing?.reviewCount || 0,
    correctCount: existing?.correctCount || 0,
  };
  if (existing) notes = notes.map((note) => note.id === id ? data : note);
  else notes.unshift(data);
  save();
  closeModal();
  updateAll();
  showToast(existing ? "오답이 수정되었습니다." : "오답이 등록되었습니다.");
}

function deleteNote(id) {
  if (!confirm("이 오답을 삭제할까요?")) return;
  notes = notes.filter((note) => note.id !== id);
  save();
  updateAll();
  showToast("오답이 삭제되었습니다.");
}

function startReview() {
  reviewQueue = getDueNotes();
  reviewIndex = 0;
  reviewCompleted = 0;
  reviewCorrect = 0;
  $("#review-empty").hidden = reviewQueue.length !== 0;
  $(".review-layout").hidden = reviewQueue.length === 0;
  if (reviewQueue.length) renderReviewCard();
  updateReviewSummary();
}

function renderReviewCard() {
  const note = reviewQueue[reviewIndex];
  $("#review-subject").textContent = note.subject;
  $("#review-difficulty").textContent = note.difficulty;
  $("#review-exam").textContent = note.exam;
  $("#review-question").textContent = note.question;
  $("#review-answer").textContent = note.answer;
  $("#review-note").textContent = note.note || "기록된 메모가 없습니다.";
  $("#answer-area").hidden = true;
  $("#reveal-button").hidden = false;
  $("#grade-buttons").hidden = true;
  $("#review-position").textContent = `${reviewIndex + 1}번째 문제`;
  $("#review-progress-label").textContent = `${reviewIndex + 1} / ${reviewQueue.length}`;
  $("#review-progress-bar").style.width = `${((reviewIndex + 1) / reviewQueue.length) * 100}%`;
}

function revealAnswer() {
  $("#answer-area").hidden = false;
  $("#reveal-button").hidden = true;
  $("#grade-buttons").hidden = false;
}

function gradeReview(grade) {
  const note = reviewQueue[reviewIndex];
  const intervals = { again: 1, hard: 2, good: 4, easy: 7 };
  const correct = grade !== "again";
  note.reviewCount = (note.reviewCount || 0) + 1;
  note.correctCount = (note.correctCount || 0) + (correct ? 1 : 0);
  note.lastReviewedAt = Date.now();
  note.nextReviewAt = Date.now() + intervals[grade] * 86400000;
  note.wrongCount = correct ? note.wrongCount : note.wrongCount + 1;
  reviewCompleted += 1;
  reviewCorrect += correct ? 1 : 0;
  activity.reviews += 1;
  activity.correct += correct ? 1 : 0;
  const today = new Date().toISOString().slice(0, 10);
  if (!activity.days.includes(today)) activity.days.push(today);
  save();
  reviewIndex += 1;
  if (reviewIndex < reviewQueue.length) renderReviewCard();
  else {
    $("#review-empty").hidden = false;
    $(".review-layout").hidden = true;
  }
  updateReviewSummary();
  updateAll();
}

function updateReviewSummary() {
  $("#review-left").textContent = Math.max(0, reviewQueue.length - reviewCompleted);
  $("#review-completed").textContent = reviewCompleted;
  $("#review-accuracy").textContent = reviewCompleted ? `${Math.round((reviewCorrect / reviewCompleted) * 100)}%` : "0%";
}

function updateAll() {
  updateDashboard();
  updateNotes();
  updateReviewSummary();
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2300);
}

document.addEventListener("click", (event) => {
  const viewTarget = event.target.closest("[data-view]");
  if (viewTarget) switchView(viewTarget.dataset.view);

  const actionTarget = event.target.closest("[data-action]");
  if (actionTarget) {
    const card = actionTarget.closest(".note-card");
    const note = notes.find((item) => item.id === card.dataset.id);
    if (actionTarget.dataset.action === "edit") openModal(note);
    if (actionTarget.dataset.action === "delete") deleteNote(note.id);
  }

  if (event.target.closest("#add-note-button") || event.target.closest("#empty-add-button")) openModal();
  if (event.target.closest("#modal-close") || event.target.closest("#modal-cancel")) closeModal();
  if (event.target.closest("#reveal-button")) revealAnswer();
  const grade = event.target.closest("[data-grade]");
  if (grade) gradeReview(grade.dataset.grade);
  if (event.target.closest("#mobile-menu")) $(".sidebar").classList.toggle("open");
});

$("#note-form").addEventListener("submit", saveNote);
$("#note-modal").addEventListener("click", (event) => {
  if (event.target === $("#note-modal")) closeModal();
});
$("#search-input").addEventListener("input", updateNotes);
$("#subject-filter").addEventListener("change", updateNotes);
$("#status-filter").addEventListener("change", updateNotes);
$("#sort-button").addEventListener("click", () => {
  sortNewest = !sortNewest;
  $("#sort-button").textContent = sortNewest ? "최근 등록순 ⌄" : "오래된 등록순 ⌄";
  updateNotes();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeModal();
});

const now = new Date();
$("#today-label").textContent = now.toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric", weekday: "long" });
updateAll();
