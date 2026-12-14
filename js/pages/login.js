(() => {
  const $=id=>document.getElementById(id);
  let mode='login',busy=false;
  const instructor=new URLSearchParams(location.search).has('instructor');
  $('show-setup').hidden=!instructor;
  function display(next) {
    mode=next; $('error').textContent='';
    $('name-field').hidden=next==='login'; $('name').required=next!=='login';
    $('mode-field').hidden=next!=='register'; $('setup-field').hidden=next!=='setup';
    $('setup-code').required=next==='setup';
    $('password').autocomplete=next==='login'?'current-password':'new-password';
    $('password').minLength=next==='login'?1:10;
    $('auth-title').textContent=next==='login'?'Welcome back':next==='setup'?'Set up instructor access':'Start your learning path';
    $('auth-description').textContent=next==='setup'?'Use the private setup code configured by the server operator.':next==='register'?'Choose your path. Your assessments stay on the server.':'Sign in to continue your learning path.';
    $('login-form').querySelector('[type=submit]').textContent=next==='login'?'Sign in →':next==='setup'?'Create instructor account →':'Create account →';
    $('show-login').setAttribute('aria-pressed',String(next==='login')); $('show-register').setAttribute('aria-pressed',String(next==='register'));
  }
  $('show-login').onclick=()=>{if(!busy)display('login');};
  $('show-register').onclick=()=>{if(!busy)display('register');};
  $('show-setup').onclick=()=>{if(!busy)display('setup');};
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
