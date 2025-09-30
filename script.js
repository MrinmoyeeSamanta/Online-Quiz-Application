    // Helpers
    function el(id) { return document.getElementById(id); }
    function decodeHTMLEntities(text){ const txt = document.createElement('textarea'); txt.innerHTML = text; return txt.value; }

    // DOM
    const startBtn = el('startBtn');
    const startCard = el('startCard');
    const quizCard = el('quizCard');
    const resultCard = el('resultCard');
    const questionText = el('questionText');
    const optionsBox = el('optionsBox');
    const qIndex = el('qIndex');
    const qTotal = el('qTotal');
    const timerDisplay = el('timerDisplay');
    const progressBar = el('progressBar');
    const feedback = el('feedback');
    const nextBtn = el('nextBtn');
    const quitBtn = el('quitBtn');
    const finalScore = el('finalScore');
    const resultText = el('resultText');
    const reviewArea = el('reviewArea');
    const highscoreBox = el('highscoreBox');
    const clearHighs = el('clearHighs');

    // Settings
    const amountInput = el('amount');
    const categorySelect = el('category');
    const difficultySelect = el('difficulty');
    const timePerQInput = el('timePerQ');

    // State
    let questions = [];
    let currentIndex = 0;
    let score = 0;
    let timer = null;
    let timeLeft = 0;
    let timePerQ = 20;
    let acceptingAnswers = true;
    let reviewMode = false;

    // Offline fallback questions (small set)
    const fallback = [
      {question:'What is the capital of France?',correct_answer:'Paris',incorrect_answers:['Madrid','Rome','Berlin']},
      {question:'Which language runs in a web browser?',correct_answer:'JavaScript',incorrect_answers:['Python','C++','Java']},
      {question:'What does CSS stand for?',correct_answer:'Cascading Style Sheets',incorrect_answers:['Computer Style Sheets','Creative Style System','Control Style Sheets']}
    ];

    // Highscore storage
    function loadHighscore(){
      const raw = localStorage.getItem('quiz_highscore');
      if(raw){
        try{const data = JSON.parse(raw); highscoreBox.textContent = `${data.score}/${data.total} — ${data.date}`;}
        catch(e){ highscoreBox.textContent = 'No highscore yet'; }
      } else highscoreBox.textContent = 'No highscore yet';
    }
    loadHighscore();

    clearHighs.addEventListener('click', ()=>{localStorage.removeItem('quiz_highscore'); loadHighscore();});

    // Build API URL
    function buildApiUrl(){
      const amount = Math.max(1, Math.min(50, Number(amountInput.value)||10));
      const category = Number(categorySelect.value)||0;
      const difficulty = difficultySelect.value;
      let url = `https://opentdb.com/api.php?amount=${amount}&type=multiple`;
      if(category) url += `&category=${category}`;
      if(difficulty) url += `&difficulty=${difficulty}`;
      return url;
    }

    async function fetchQuestions(){
      const url = buildApiUrl();
      try{
        const res = await fetch(url);
        if(!res.ok) throw new Error('Network error');
        const data = await res.json();
        if(data.response_code !== 0 || !data.results || data.results.length===0) throw new Error('No questions returned');

        // Normalize
        return data.results.map(r=>({
          question:decodeHTMLEntities(r.question),
          correct:decodeHTMLEntities(r.correct_answer),
          incorrect:r.incorrect_answers.map(a=>decodeHTMLEntities(a))
        }));
      }catch(err){
        console.warn('Fetch failed, using fallback',err);
        return fallback;
      }
    }

    function shuffle(a){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]] } return a }

    function startQuiz(loadedQuestions){
      questions = loadedQuestions.slice();
      shuffle(questions);
      currentIndex = 0; score = 0; reviewMode = false;
      qTotal.textContent = questions.length;
      startCard.classList.add('hidden'); quizCard.classList.remove('hidden'); resultCard.classList.add('hidden');
      showQuestion();
    }

    function showQuestion(){
      acceptingAnswers = true; feedback.textContent=''; reviewArea.innerHTML='';
      const q = questions[currentIndex];
      qIndex.textContent = currentIndex+1;
      questionText.textContent = q.question;

      // Prepare options
      const opts = [q.correct,...q.incorrect];
      shuffle(opts);
      optionsBox.innerHTML = '';
      opts.forEach((optText, i)=>{
        const btn = document.createElement('button');
        btn.className = 'option'; btn.setAttribute('role','listitem'); btn.tabIndex = 0;
        btn.innerHTML = `<div>${optText}</div>`;
        btn.addEventListener('click', ()=> handleAnswer(btn,optText));
        optionsBox.appendChild(btn);
      });

      // Timer
      timePerQ = Math.max(5, Math.min(120, Number(timePerQInput.value)||20));
      timeLeft = timePerQ; updateTimerDisplay(); startTimer();
      updateProgress();
      nextBtn.disabled = true;
    }

    function updateProgress(){
      const pct = Math.round(((currentIndex)/(questions.length))*100);
      progressBar.style.width = pct + '%';
    }

    function startTimer(){
      clearInterval(timer);
      timer = setInterval(()=>{
        timeLeft -= 1; updateTimerDisplay();
        if(timeLeft<=0){ clearInterval(timer); handleTimeUp(); }
      },1000);
    }

    function updateTimerDisplay(){ timerDisplay.textContent = timeLeft + 's'; }

    function handleTimeUp(){
      acceptingAnswers = false;
      feedback.textContent = 'Time is up!';
      // mark correct answer
      revealCorrect();
      nextBtn.disabled = false;
    }

    function revealCorrect(){
      const q = questions[currentIndex];
      const buttons = Array.from(optionsBox.children);
      buttons.forEach(btn=>{
        const txt = btn.textContent.trim();
        if(txt === q.correct){ btn.classList.add('correct') }
      });
    }

    function handleAnswer(btn, selected){
      if(!acceptingAnswers) return;
      acceptingAnswers = false; clearInterval(timer);
      const q = questions[currentIndex];
      const buttons = Array.from(optionsBox.children);
      buttons.forEach(b=>b.classList.remove('correct','wrong'));

      if(selected === q.correct){
        btn.classList.add('correct'); score += 1; feedback.textContent = 'Correct!';
      } else {
        btn.classList.add('wrong'); feedback.textContent = 'Incorrect!';
        // show correct
        buttons.forEach(b=>{ if(b.textContent.trim()===q.correct) b.classList.add('correct') });
      }
      nextBtn.disabled = false;
    }

    nextBtn.addEventListener('click', ()=>{
      if(currentIndex < questions.length -1){ currentIndex +=1; showQuestion(); }
      else finishQuiz();
    });

    quitBtn.addEventListener('click', ()=>{
      if(confirm('Quit quiz? Your progress will be lost.')){ resetToStart(); }
    });

    function finishQuiz(){
      clearInterval(timer);
      quizCard.classList.add('hidden'); resultCard.classList.remove('hidden');
      finalScore.textContent = `${score} / ${questions.length}`;
      resultText.textContent = `You answered ${score} out of ${questions.length} correctly.`;
      // Save highscore if better
      try{
        const prev = JSON.parse(localStorage.getItem('quiz_highscore')||'null');
        if(!prev || score > prev.score){
          const now = new Date().toLocaleString();
          localStorage.setItem('quiz_highscore', JSON.stringify({score, total:questions.length, date:now}));
        }
      }catch(e){/*ignore*/}
      loadHighscore();

      // Prepare review area
      reviewArea.innerHTML = '';
      questions.forEach((q,i)=>{
        const item = document.createElement('div');
        item.style.padding='8px'; item.style.borderTop='1px solid rgba(255,255,255,0.02)';
        item.innerHTML = `<strong>Q${i+1}:</strong> ${q.question} <div class="small-muted">Answer: ${q.correct}</div>`;
        reviewArea.appendChild(item);
      });
    }

    function resetToStart(){
      clearInterval(timer);
      startCard.classList.remove('hidden'); quizCard.classList.add('hidden'); resultCard.classList.add('hidden');
    }

    // Start flow
    startBtn.addEventListener('click', async ()=>{
      startBtn.disabled = true; startBtn.textContent = 'Loading...';
      const qs = await fetchQuestions();
      startBtn.disabled = false; startBtn.textContent = 'Start Quiz';
      startQuiz(qs);
    });

    // Review & restart
    el('restartBtn').addEventListener('click', ()=>{ resetToStart(); });
    el('reviewBtn').addEventListener('click', ()=>{ quizCard.classList.add('hidden'); resultCard.classList.remove('hidden'); });

    // Keyboard accessibility: allow option selection via Enter
    optionsBox.addEventListener('keydown', (e)=>{
      if(e.key === 'Enter' && document.activeElement.classList.contains('option')){
        document.activeElement.click();
      }
    });

    // Init
    loadHighscore();
  