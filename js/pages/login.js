(() => {
  const $=id=>document.getElementById(id);
  let mode='login',busy=false;
  const instructor=new URLSearchParams(location.search).has('instructor');
  $('show-setup').hidden=!instructor;
  if (instructor) {
    document.title='Instructor sign in · OOP Adaptive Learning';
    document.body.classList.add('instructor-signin');
    $('auth-eyebrow').textContent='INSTRUCTOR WORKSPACE';
    document.querySelector('.auth-tabs').hidden=true;
    const access=document.querySelector('#access-link');
    access.href='index.html'; access.textContent='← Student sign in';
    document.querySelector('.topbar .context').textContent='Instructor access';
    document.querySelector('.welcome-copy').innerHTML=`<span class="eyebrow">TEACHING & LEARNING</span>
      <h1>A clear view of<br><span>every learning path.</span></h1>
      <p>Manage the course and follow how students learn. Keep content consistent across traditional and adaptive paths.</p>
      <div class="welcome-features"><div><strong>Course content</strong><p>Manage lessons, prerequisites, and assessment questions.</p></div>
      <div><strong>Student progress</strong><p>Review mastery and assessment history for each learner.</p></div>
      <div><strong>Learning comparison</strong><p>Compare both paths using placement, final scores, completion, and practice activity.</p></div></div>`;
  }
  function display(next) {
    mode=next; $('error').textContent='';
    $('name-field').hidden=next==='login'; $('name').required=next!=='login';
    $('mode-field').hidden=next!=='register'; $('setup-field').hidden=next!=='setup';
    $('setup-code').required=next==='setup';
    $('password').autocomplete=next==='login'?'current-password':'new-password';
    $('password').minLength=next==='login'?1:10;
    $('auth-title').textContent=next==='login'?(instructor?'Instructor sign in':'Welcome back'):next==='setup'?'Set up instructor access':'Start your learning path';
    $('auth-description').textContent=next==='setup'?'Create the first instructor account for this course.':next==='register'?'Choose how you’ll work through the course.':instructor?'Sign in with your existing instructor account.':'Sign in to continue your learning path.';
    $('password-hint').hidden=next==='login';
    $('show-setup').textContent=next==='setup'?'Back to instructor sign in':'First-time instructor setup';
    $('login-form').querySelector('[type=submit]').textContent=next==='login'?'Sign in →':next==='setup'?'Create instructor account →':'Create account →';
    $('show-login').setAttribute('aria-pressed',String(next==='login')); $('show-register').setAttribute('aria-pressed',String(next==='register'));
  }
  $('show-login').onclick=()=>{if(!busy)display('login');};
  $('show-register').onclick=()=>{if(!busy)display('register');};
  $('show-setup').onclick=()=>{if(!busy)display(mode==='setup'?'login':'setup');};
  $('login-form').onsubmit=async event=>{
    event.preventDefault();if(busy)return;busy=true;
    const submit=event.currentTarget.querySelector('[type=submit]');submit.disabled=true;$('error').textContent='';
    const body={email:$('email').value,password:$('password').value};
    if(mode!=='login')body.name=$('name').value;
    if(mode==='register')body.learning_mode=$('learning-mode').value;
    if(mode==='setup')body.setup_code=$('setup-code').value;
    try {
      const {user}=await StudentApi.request('/auth/'+(mode==='setup'?'instructor-setup':mode),body);
      location.href=user.role==='instructor'?'instructor.html':'dashboard.html';
    } catch(error){$('error').textContent=error.message;busy=false;submit.disabled=false;}
  };
  StudentApi.identity().then(({user})=>{
    if(user){$('profile-status').textContent=`Signed in as ${user.name}`;$('resume').href=user.role==='instructor'?'instructor.html':'dashboard.html';$('resume').hidden=false;}
  }).catch(error=>$('error').textContent=error.message);
  display('login');
})();
