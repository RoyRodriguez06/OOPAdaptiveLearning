/* One question at a time. Answers stay in this form until the server scores them. */
window.Assessment = (() => {
  function question(item, index) {
    const { esc, codeBlock } = StudentUI;
    return `<fieldset class="question" data-index="${index}" hidden>
      <legend class="sr-only">Question ${index + 1}: ${esc(item.question)}</legend>
      <p class="qnum">Question ${index + 1}</p>
      <h2 class="prompt" tabindex="-1">${esc(item.question)}</h2>
      ${item.code ? codeBlock(item.code, 'Read the Java code') : ''}
      <div class="options">${Object.entries(item.options).map(([key, label]) =>
        `<label class="option"><input type="radio" name="${item.question_id}" value="${esc(key)}"><span class="option-letter" aria-hidden="true">${esc(key)}</span><span>${esc(label)}</span></label>`).join('')}</div>
    </fieldset>`;
  }

  function mount(main, { title, description, eyebrow, note = '', questions, topicTitle, backHref, backLabel, send }) {
    const { esc } = StudentUI;
    main.innerHTML=`<div class="page-head assessment-heading"><a class="back-link" href="${backHref}">← ${esc(backLabel)}</a>
      <span class="eyebrow">${esc(eyebrow)}</span><h1>${esc(title)}</h1><p>${esc(description)}</p></div>
      ${note}<form id="assessment" novalidate>
        <div class="assessment-progress"><span id="question-position"></span><span id="count" aria-live="polite"></span></div>
        <div class="progress assessment-track" role="progressbar" aria-label="Questions answered" aria-valuemin="0" aria-valuemax="${questions.length}" aria-valuenow="0"><span></span></div>
        <p class="assessment-topic" id="question-topic"></p>
        ${questions.map(question).join('')}
        <section class="card answer-review" id="answer-review" hidden><span class="eyebrow">BEFORE YOU SUBMIT</span><h2 tabindex="-1">Ready to check your answers?</h2><p>You can revisit any question. Your results are recorded when you submit.</p><div class="review-grid">${questions.map((q,i)=>`<button class="review-question" type="button" data-question="${i}" aria-label="Review question ${i+1}"><span>${i+1}</span><small>Not answered</small></button>`).join('')}</div></section>
        <p class="error-text" role="alert"></p>
        <div class="assessment-actions"><button type="button" class="btn secondary" id="back">← Back</button><span class="assessment-note">${questions.length} questions · Take your time</span><button type="button" class="text-button" id="return-review" hidden>Back to review</button><button type="button" class="btn" id="next">Next →</button><button type="submit" class="btn" hidden>Submit answers</button></div>
        <p class="assessment-local-note">You can go back and change any answer before submitting.</p>
      </form>`;
    const form=main.querySelector('form');
    const fields=[...form.querySelectorAll('fieldset')];
    const review=form.querySelector('#answer-review');
    const next=form.querySelector('#next');
    const back=form.querySelector('#back');
    const submit=form.querySelector('[type=submit]');
    const error=form.querySelector('[role=alert]');
    let current=0, busy=false, hasReviewed=false;
    const answers=()=>Object.fromEntries(new FormData(form));
    function counts() {
      const selected=answers(), count=Object.keys(selected).length;
      form.querySelector('#count').textContent=`${count} of ${questions.length} answered`;
      const track=form.querySelector('.assessment-track');
      track.setAttribute('aria-valuenow',count);
      track.firstElementChild.style.width=`${100*count/questions.length}%`;
      form.querySelectorAll('.review-question').forEach((b,i)=>{
        const done=Object.hasOwn(selected,String(questions[i].question_id));
        b.classList.toggle('answered',done); b.querySelector('small').textContent=done?'Answered':'Not answered';
      });
    }
    function show(index, focus=true) {
      current=index; const reviewing=index===questions.length;
      if(reviewing)hasReviewed=true;
      form.querySelector('#return-review').hidden=reviewing||!hasReviewed;
      fields.forEach((f,i)=>f.hidden=i!==index);review.hidden=!reviewing;
      form.querySelector('#question-position').textContent=reviewing?'Review your answers':`Question ${index+1} of ${questions.length}`;
      form.querySelector('#question-topic').textContent=reviewing?'':topicTitle(questions[index].topic_id);
      back.disabled=index===0; next.hidden=reviewing;submit.hidden=!reviewing;
      next.textContent=index===questions.length-1?'Review answers →':'Next →';
      error.textContent='';counts();
      if(focus) {
        const heading=reviewing?review.querySelector('h2'):fields[index].querySelector('.prompt');
        heading.focus({preventScroll:true});form.scrollIntoView({block:'start'});
      }
    }
    form.querySelector('#return-review').addEventListener('click',()=>{if(!busy)show(questions.length);});
    next.addEventListener('click',()=>{
      if(busy)return;
      if(!fields[current].querySelector('input:checked')) {
        error.textContent='Choose an answer before continuing.';
        fields[current].querySelector('input').focus();return;
      }
      show(current+1);
    });
    back.addEventListener('click',()=>{if(!busy&&current>0)show(current-1);});
    form.querySelectorAll('.review-question').forEach(b=>b.addEventListener('click',()=>{if(!busy)show(Number(b.dataset.question));}));
    form.addEventListener('change',()=>{error.textContent='';counts();});
    form.addEventListener('submit',async event=>{
      event.preventDefault();if(busy)return;
      // Enter inside a question advances; only the review pane can submit.
      if(current!==questions.length){next.click();return;}
      const selected=answers();
      const missing=questions.findIndex(q=>!Object.hasOwn(selected,String(q.question_id)));
      if(missing!==-1){show(missing);error.textContent='Answer this question before submitting.';return;}
      busy=true;const controls=[...form.querySelectorAll('button')];controls.forEach(b=>b.disabled=true);
      submit.textContent='Saving…';error.textContent='';
      try {const {attempt}=await send(selected);location.href=`results.html?attempt=${attempt.attempt_id}`;}
      catch(failure) {
        error.textContent=`${failure.message} Your selections are still here. You can retry without creating a duplicate result.`;
        busy=false;controls.forEach(b=>b.disabled=false);submit.textContent='Submit answers';
      }
    });
    show(0,false);
  }
  return { mount };
})();
