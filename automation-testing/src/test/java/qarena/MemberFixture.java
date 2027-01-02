package qarena;

import com.microsoft.playwright.Page;
import com.microsoft.playwright.Route;
import java.util.regex.Pattern;

// This test double only intercepts Vite's local client module inside Playwright.
// No test sign-in route or credential is added to the deployed application.
final class MemberFixture {
    static void install(Page page, boolean member) {
        String module = """
            const id = '00000000-0000-4000-8000-000000000001';
            const provider=sessionStorage.getItem('test.provider')||'email';
            const user = {id,factors:[{id:'device',factor_type:'totp',status:'verified'}],app_metadata:{provider,providers:[provider]}, email:'qa@example.invalid',user_metadata:{display_name:'Tester'}};
            const key = 'test.session';
            if (sessionStorage.getItem(key) === null) sessionStorage.setItem(key, 'INITIAL');
            const active = () => sessionStorage.getItem(key) === 'yes';
            const listeners = new Set();
            function emit(event) { for(const cb of listeners) cb(event, active() ? {user} : null); }
            const reports = () => JSON.parse(sessionStorage.getItem('test.reports') || '[]');
            export const supabase = {
              auth: {
                mfa:{async getAuthenticatorAssuranceLevel(){return {data:{currentLevel:'aal2'},error:null}}},
                onAuthStateChange(cb) {
                  listeners.add(cb);
                  cb('INITIAL_SESSION',active()?{user}:null);
                  return {data:{subscription:{unsubscribe:()=>listeners.delete(cb)}}};
                },
                async getUser(){return {data:{user:active()?user:null},error:null}},
                async reauthenticate(){
                  sessionStorage.setItem('test.code.sent','yes');
                  return {error:null};
                },
                async updateUser(attributes){
                  if(!active()||provider!=='email')throw Error('Unexpected update');
                  if(attributes.current_password!=='Demo-Old-01')return {error:{code:'invalid_credentials'}};
                  if(attributes.password!=='Demo-New-02')return {error:{code:'weak_password'}};
                  if(!attributes.nonce)return {error:{code:'reauthentication_needed'}};
                  if(attributes.nonce!=='123456')return {error:{code:'reauthentication_not_valid'}};
                  return {data:{user},error:null};
                },
                async signInWithPassword(){
                  sessionStorage.setItem(key,'yes'); emit('SIGNED_IN'); return {data:{session:{user}}}
                },
                async signOut(){sessionStorage.setItem(key,'no');emit('SIGNED_OUT');return {error:null}}
              },
              from(table) {
                if(table==='qa_attempts'){
                  let data=JSON.parse(sessionStorage.getItem('test.attempts')||'[]');
                  return {select(){return this},eq(key,value){data=data.filter(r=>r[key]===value);return this},
                    order(){return this},range(a,b){return {data:data.slice(a,b+1),count:data.length,error:null,abortSignal(){return this}}}};
                }
                // Profile editor fixture
                const data = table==='challenges' ? [{id:'calculator',title:'Calculator',difficulty:'Easy',bug_count:5,max_xp:100}]
                  : sessionStorage.getItem('test.badges') && table==='achievements' ? [{id:'first',title:'First confirmed defect'},{id:'five',title:'Five confirmed defects'}]
                  : sessionStorage.getItem('test.badges') && table==='user_achievements' ? [{achievement_id:'first',awarded_at:'2026-11-15T00:00:00Z'}]
                  : table==='xp_transactions' ? reports().filter(r=>r.verified_at).map(r=>({
                      report_id:r.id,challenge_id:r.challenge_id,verified_at:r.verified_at,xp:20
                    })) : table==='bug_reports' ? reports() : [];
                return {data,error:null,abortSignal(){return this},select(){return this},eq(){return this},not(){return this},order(){return this},
                  range(a,b){this.data=data.slice(a,b+1);this.count=data.length;return this},
                  async single(){return {data:{display_name:'Tester',bio:'',avatar:'',github:'',linkedin:''}}},
                  async maybeSingle(){return {data:{display_name:'Tester',avatar:''}}}};
              },
              rpc(name,args) {
                const response=this.fixtureRpc(name,args);
                response.abortSignal=()=>response;
                return response;
              },
              async fixtureRpc(name,args) {
                if(name==='qa_registered')return {data:true,error:null};
                if(name==='qa_daily' && active() && args.p_account===id){
                  const day='2026-12-23', key='test.daily';
                  const d=JSON.parse(sessionStorage.getItem(key)||'null')||{
                    day,topic:'Testing',prompt:'Which test checks a specific fix?',
                    choices:['Load','Retesting','Stress'],last:null,done:false,tries:0,streak:2,best:2,recent:0
                  };
                  if(args.p_choice && !d.done){
                    if(args.p_day!==day)throw Error('Stale practice');
                    d.last=args.p_choice;
                    d.tries++;
                    if(d.last===2)Object.assign(d,{done:true,active:true,streak:3,best:3,recent:1,explanation:'Retest the fix.'});
                    sessionStorage.setItem(key,JSON.stringify(d));
                  }
                  return {data:d,error:null};
                }
                if(name==='qa_board_page' && active()){
                  const board=JSON.parse(sessionStorage.getItem('test.board')||'{}');
                  const alias=board.alias||null;
                  if(args.p_period==='alias')return {data:{alias},error:null};
                  const all=board[args.p_period]||[], top=all.filter(r=>r.place<=3);
                  const matches=all.filter(r=>r.handle.toLowerCase().includes(args.p_search.toLowerCase()));
                  const pages=Math.max(1,Math.ceil(matches.length/10)), current=Math.min(pages,args.p_page);
                  return {data:{alias,total:all.length,matched:matches.length,pages,current,
                    mine:all.find(r=>r.handle===alias)||null,top:top.slice(0,12),topCount:top.length,
                    rows:matches.slice((current-1)*10,current*10)},error:null};
                }
                if(name==='qa_board' && active()){
                  const board=JSON.parse(sessionStorage.getItem('test.board')||'{}');
                  return {data:{alias:board.alias||null,rows:board[args.p_period]||[]},error:null};
                }
                if(name==='qa_board_alias' && active()){
                  const board=JSON.parse(sessionStorage.getItem('test.board')||'{}');
                  board.alias=args.p_handle;
                  sessionStorage.setItem('test.board',JSON.stringify(board));
                  return {error:null};
                }
                if(name==='qa_sync_badges' && active())return {error:null};
                if(name==='qa_file_report' && active() && args.p_account===id){
                  const d=args.p_details, rows=reports(), now=new Date().toISOString();
                  const attempts=JSON.parse(sessionStorage.getItem('test.attempts')||'[]');
                  const ticket=1001+attempts.length;
                  const original=rows.find(r=>r.rule===d.expected);
                  const outcome=d.steps.length<12||d.expected!=='difference'?'Rejected':original?'Duplicate':'Accepted';
                  const feedback=outcome==='Rejected'?'Check your inputs and steps.':original?'Already reported. No extra XP.':'Defect verified.';
                  const report_id=outcome==='Rejected'?null:original?.id||'demo-'+ticket;
                  if(outcome==='Accepted'){
                    rows.push({...d,id:report_id,rule:d.expected,challenge_id:args.p_lab,verified_at:now,created_at:now});
                    sessionStorage.setItem('test.reports',JSON.stringify(rows));
                  }
                  attempts.unshift({ticket,outcome,feedback,user_id:id,details:d,challenge_id:args.p_lab,report_id,created_at:now});
                  sessionStorage.setItem('test.attempts',JSON.stringify(attempts));
                  return {data:{ticket,outcome,feedback},error:null};
                }
                if(name!=='qa_submit'||!active()||args.p_account!==id) throw Error('Unexpected write');
                const rows=reports();
                if(rows.some(r=>r.rule===args.p_expected)) return {data:false};
                rows.push({rule:args.p_expected,actual:args.p_actual,title:args.p_title,steps:args.p_steps,
                  priority:args.p_priority,severity:args.p_severity});
                sessionStorage.setItem('test.reports',JSON.stringify(rows));
                return {data:true,error:null};
              }
            };
            """.replace("'INITIAL'",member ? "'yes'" : "'no'");
        page.route(Pattern.compile("^http://localhost:5173/src/lib/supabase[.]ts(?:[?].*)?$"),
            route -> route.fulfill(new Route.FulfillOptions().setContentType("application/javascript").setBody(module)));
    }
}
