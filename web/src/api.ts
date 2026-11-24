let csrf='';
export async function api(path:string,method='GET',body?:object|FormData){
 const response=await fetch('/api/'+path,{method,credentials:'same-origin',headers:{...(method!=='GET'?{'X-CSRFToken':csrf}:{}),...(body&&!(body instanceof FormData)?{'Content-Type':'application/json'}:{})},body:body instanceof FormData?body:body?JSON.stringify(body):undefined});
 const data=response.status===204?{}:await response.json();
 if(!response.ok)throw new Error(typeof data.detail==='string'?data.detail:JSON.stringify(data));
 if(data.csrfToken)csrf=data.csrfToken;
 return data;
}
