/* Cookie sessions identify users. No grades or credentials are kept in browser storage. */
window.StudentApi = (() => {
  let csrf = null;
  async function request(path, data) {
    if (data !== undefined && !csrf) await identity();
    let response;
    try {
      response = await fetch(`/api${path}`, {method:data===undefined?'GET':'POST', credentials:'same-origin', cache:'no-store',
        headers:data===undefined?{}:{'Content-Type':'application/json','X-CSRF-Token':csrf},
        body:data===undefined?undefined:JSON.stringify(data)});
    } catch { throw new Error('Could not reach the learning server. Check your connection and try again.'); }
    const result = await response.json().catch(()=>null);
    if (!response.ok || !result) {
      const error = new Error(result?.error?.message || 'The server could not complete this request.');
      error.code=result?.error?.code; error.status=response.status;
      if(error.code==='csrf_required') csrf=null;
      throw error;
    }
    if(result.csrf_token) csrf=result.csrf_token;
    return result;
  }
  async function identity() { return request('/auth/session'); }
  async function dashboard() {
    const {user}=await identity();
    if(!user || user.role!=='student') return null;
    return request(`/students/${user.student_id}/dashboard`);
  }
  async function begin(student,kind,topic_id) {
    return request(`/students/${student.student_id}/assessments`,{kind,...(topic_id?{topic_id}:{})});
  }
  async function submit(student,assessment,answers,session_id,request_id) {
    return request(`/students/${student.student_id}/${assessment}`,{answers,session_id,request_id});
  }
  async function logout() { await request('/auth/logout',{}); location.href='index.html'; }
  return {request,identity,dashboard,begin,submit,logout};
})();
