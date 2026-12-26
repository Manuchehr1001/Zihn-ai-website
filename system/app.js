/* Zihn AI — система управления центром */
{
/* ================= УТИЛИТЫ ================= */
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const ds=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const addDays=(day,n)=>{const x=new Date(day+'T00:00:00');x.setDate(x.getDate()+n);return ds(x)};
const pd=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const addD=(s,n)=>{const d=pd(s);d.setDate(d.getDate()+n);return ds(d)};
const diffD=(a,b)=>Math.round((pd(b)-pd(a))/864e5);
const TODAY=ds(new Date());
const ym=s=>s.slice(0,7);
let lang='ru';try{lang=localStorage.getItem('zihn-lang')||'ru'}catch(e){}
const MON={ru:['янв','фев','мар','апр','мая','июн','июл','авг','сен','окт','ноя','дек'],tj:['январ','феврал','март','апрел','май','июн','июл','август','сентябр','октябр','ноябр','декабр']};
const MONF={ru:['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'],tj:['Январ','Феврал','Март','Апрел','Май','Июн','Июл','Август','Сентябр','Октябр','Ноябр','Декабр']};
const WD={ru:['Вс','Пн','Вт','Ср','Чт','Пт','Сб'],tj:['Яш','Дш','Сш','Чш','Пш','Ҷм','Шб']};
const WDF={ru:['Воскресенье','Понедельник','Вторник','Среда','Четверг','Пятница','Суббота'],tj:['Якшанбе','Душанбе','Сешанбе','Чоршанбе','Панҷшанбе','Ҷумъа','Шанбе']};
const fd=s=>{if(!s)return '';const d=pd(s);return d.getDate()+' '+MON[lang][d.getMonth()]};
const fdy=s=>s?fd(s)+' '+pd(s).getFullYear():'';
const fm=k=>{const [y,m]=k.split('-').map(Number);return MONF[lang][m-1]+' '+y};
const money=n=>Math.round(n).toLocaleString('ru-RU')+' сом.';
const pct=(a,b)=>b?Math.round(a/b*100):0;
const pc=v=>v==null?'—':v+'%';
const gcol=v=>v>=85?'#5ef0b4':v>=60?'#ffb85c':'#ff7a6b';
const fsize=n=>n<1048576?Math.max(1,Math.round(n/1024))+' КБ':(n/1048576).toFixed(1)+' МБ';
const toast=m=>{const el=$('#toast');el.textContent=m;el.classList.add('on');clearTimeout(toast.h);toast.h=setTimeout(()=>el.classList.remove('on'),2400)};

/* логин латиницей из имени */
const TR={а:'a',б:'b',в:'v',г:'g',ғ:'gh',д:'d',е:'e',ё:'yo',ж:'zh',з:'z',и:'i',ӣ:'i',й:'y',к:'k',қ:'q',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ӯ:'u',ф:'f',х:'kh',ҳ:'h',ч:'ch',ҷ:'j',ш:'sh',щ:'sch',ъ:'',ы:'y',ь:'',э:'e',ю:'yu',я:'ya'};
const latin=s=>String(s||'').toLowerCase().split('').map(c=>TR[c]??c).join('').replace(/[^a-z0-9]+/g,'');
function makeLogin(first,last,users){const base=[latin(first),latin(last)].filter(Boolean).join('.')||'user';let l=base,i=2;while(users.some(u=>u.login===l))l=base+i++;return l}
/* пароль: 1 большая, 3 маленькие буквы и 4 цифры */
function makePass(){const U='ABCDEFGHJKLMNPQRSTUVWXYZ',L='abcdefghijkmnpqrstuvwxyz',D='23456789';
  const rnd=n=>{try{const a=new Uint32Array(1);crypto.getRandomValues(a);return a[0]%n}catch(e){return Math.floor(Math.random()*n)}};
  const ch=[U[rnd(U.length)],L[rnd(L.length)],L[rnd(L.length)],L[rnd(L.length)],D[rnd(8)],D[rnd(8)],D[rnd(8)],D[rnd(8)]];
  for(let i=ch.length-1;i>0;i--){const j=rnd(i+1);[ch[i],ch[j]]=[ch[j],ch[i]]}return ch.join('')}
const passRules=p=>({len:p.length>=6,up:/[A-ZА-ЯЁ]/.test(p),low:/[a-zа-яё]/.test(p),dig:/\d/.test(p)});
const passOK=p=>Object.values(passRules(p)).every(Boolean);
/* родитель из отчества: Рустамович → Рустам; фамилия в мужской форме */
const fatherFrom=pat=>{const s=String(pat||'').trim();if(!s)return '';const r=s.replace(/(овна|евна|ична|ович|евич|ич)$/i,'');return r&&r!==s?r:''};
const maleLast=l=>String(l||'').replace(/(ов|ев|ин)а$/i,'$1');
const phoneDigits=p=>{let d=String(p||'').replace(/\D/g,'');if(d.length===9)d='992'+d;return d.length>=11?d:''};
/* на GitHub Pages или своём домене ссылка берётся с текущего адреса; в предпросмотре — адрес GitHub Pages */
/* логотип и «На сайт» ведут на главный сайт: рядом с системой (../) или, в предпросмотре, на страницу сайта */
const IS_PREVIEW=!/^https?:$/.test(location.protocol)||/claude|anthropic|usercontent/.test(location.hostname);
document.querySelectorAll('a.siteLink').forEach(a=>{if(IS_PREVIEW&&/^https?:$/.test(location.protocol)){a.href='https://claude.ai/artifact/WCztMg9wWYvYxnPN3sN83z';a.target='_blank';a.rel='noopener'}else a.href=new URL('../',location.href).href});
const SYS_URL=/^https?:$/.test(location.protocol)&&!/claude|anthropic|usercontent/.test(location.hostname)?location.origin+location.pathname:'https://zihnai.org/system/';

/* файлы ДЗ: IndexedDB (до 25 МБ) */
const IDB={db:null,
 open(){return new Promise((res,rej)=>{if(this.db)return res(this.db);try{const r=indexedDB.open('zihn-files',1);r.onupgradeneeded=()=>r.result.createObjectStore('f');r.onsuccess=()=>{this.db=r.result;res(this.db)};r.onerror=()=>rej(r.error)}catch(e){rej(e)}})},
 async put(k,v){const d=await this.open();return new Promise((res,rej)=>{const tx=d.transaction('f','readwrite');tx.objectStore('f').put(v,k);tx.oncomplete=()=>res();tx.onerror=()=>rej(tx.error)})},
 async get(k){const d=await this.open();return new Promise((res,rej)=>{const q=d.transaction('f').objectStore('f').get(k);q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)})}};
const MAXF=25*1024*1024;
/* аватарки: квадрат 256px в IndexedDB, в памяти — готовые ссылки */
const AV=new Map();
async function loadAvatars(){for(const u of DB.users){if(!u.av||AV.has(u.av))continue;try{const b=await IDB.get(u.av);if(b)AV.set(u.av,URL.createObjectURL(b))}catch(e){}}}
const initials=n=>String(n||'?').split(/\s+/).map(x=>x[0]||'').join('').slice(0,2).toUpperCase();
const ava=(u,cls='')=>{const src=u?.av&&(/^(https?|blob):/.test(u.av)?u.av:AV.get(u.av));return `<span class="av ${cls}" aria-hidden="true">${src?`<img src="${src}" alt="">`:esc(initials(u?.name))}</span>`};
const squareBlob=(file,size=256)=>new Promise((res,rej)=>{const img=new Image();img.onload=()=>{const m=Math.min(img.width,img.height),c=document.createElement('canvas');c.width=c.height=size;c.getContext('2d').drawImage(img,(img.width-m)/2,(img.height-m)/2,m,m,0,0,size,size);URL.revokeObjectURL(img.src);c.toBlob(b=>b?res(b):rej(new Error('img')),'image/webp',.86)};img.onerror=()=>rej(new Error('img'));img.src=URL.createObjectURL(file)});
async function setAvatar(u,file){if(!u||!file)return;if(!/^image\//.test(file.type)){toast('JPG / PNG');return}const b=await squareBlob(file);if(TOK){u.av=await upFile('av/'+u.id+'-'+Date.now()+'.webp',b,'image/webp');saveDB();return}const k='av-'+u.id+'-'+Date.now();await IDB.put(k,b);AV.set(k,URL.createObjectURL(b));u.av=k;saveDB()}
/* поле «Фото» в формах: превью и файл в памяти до сохранения */
const photoField=(id,u)=>`<div class="phf"><span id="${id}Prev">${ava(u,'lg')}</span><div><label class="btn sm" style="margin:0">${u?.av?t('chPhoto'):t('upPhoto')}<input type="file" id="${id}" accept="image/*" hidden></label><p class="hint" style="margin:6px 0 0">${t('photoHint')}</p></div></div>`;
function bindPhoto(id,box){$('#'+id)?.addEventListener('change',e=>{const f=e.target.files[0];if(!f)return;box.file=f;$('#'+id+'Prev').innerHTML=`<span class="av lg"><img src="${URL.createObjectURL(f)}" alt=""></span>`})}

/* ================= ТЕКСТЫ ================= */
const T={ru:{
rp:{sub:'Официальный отчёт за период: распечатайте или сохраните в PDF',p_day:'День',p_week:'Неделя',p_month:'Месяц',p_q:'3 месяца',p_h:'6 месяцев',p_year:'Год',end:'По дату',print:'Распечатать',pdf:'Сохранить в PDF',pdfHint:'В окне печати выберите «Сохранить как PDF». Если кнопка не открывает печать в предпросмотре, откройте систему по ссылке GitHub Pages.',sections:'Разделы',title:'Отчёт о деятельности центра',center:'ИИ-центр Zihn AI · Истаравшан',period:'Период',made:'Сформирован',by:'Составил',no:'Рег. номер',s1:'Общие показатели',s2:'Студенты',s3:'Посещаемость и успеваемость',s4:'Финансы',s5:'Должники на дату отчёта',s6:'Заявки',activeEnd:'Учатся на конец периода',newEnr:'Новых записей',fin:'Окончили',drop:'Ушли',rev:'Доходы',exp:'Расходы',profit:'Прибыль',debt:'Долги студентов',leads:'Заявок',conv:'Записались из заявок',att:'Посещаемость',avg:'Средний балл',lessons:'Уроков проведено',studs:'Студентов',newList:'Новые записи',finList:'Окончили курс',dropList:'Ушли с курса',stage:'Этап',reason:'Причина',byCourse:'Доходы и расходы по курсам',byMethod:'Оплаты по способам',byCat:'Расходы по категориям',payList:'Оплаты за период',expList:'Расходы за период',total:'Итого',byStatus:'По статусам',bySource:'По источникам',sign1:'Руководитель',sign2:'Администратор',signDate:'Дата',page:'Документ сформирован в системе Zihn AI',none:'За период нет записей'},lTitle:'Система управления центром',lSub:'Студенты, группы, посещаемость, оценки, домашние задания и оплаты в одном месте. У каждого свой вход и только свои разделы.',lH:'Вход',login:'Логин',pass:'Пароль',enter:'Войти',demoAcc:'Демо-входы (пароль Zihn2026):',badLogin:'Неверный логин или пароль',logout:'Выйти',
r_director:'Руководитель',r_admin:'Администратор',r_teacher:'Учитель',r_student:'Студент',r_parent:'Родитель',
n_reports:'Отчёты',n_dash:'Обзор',n_leads:'Заявки',n_students:'Студенты',n_groups:'Группы',n_courses:'Курсы и цены',n_journal:'Журнал',n_homework:'Домашние задания',n_schedule:'Расписание',n_finance:'Финансы',n_payments:'Оплаты',n_content:'Сайт',n_staff:'Сотрудники',n_settings:'Профиль',n_me:'Главная',n_mygrades:'Оценки',n_myhw:'Задания',n_mygroups:'Мои группы',
demoBar:'Сейчас открыты демо-данные. Попробуйте всё, а перед реальной работой очистите их в настройках.',toSettings:'Настройки',
dashSub:'Главные цифры центра',active:'Учатся сейчас',finished:'Окончили',dropped:'Ушли',retention:'Доходят до конца',revMonth:'Доход за месяц',expMonth:'Расходы за месяц',profit:'Прибыль',debts:'Долги студентов',newLeads:'Новые заявки',conv:'конверсия',margin:'маржа',
chRev:'Доход и расходы',chRevSub:'Последние 6 месяцев',income:'Доход',expense:'Расход',chDrop:'Когда уходят студенты',chDropSub:'Этап курса в момент ухода',chWhy:'Почему уходят',chCourse:'По курсам',attG:'Посещаемость по группам',
st_w1:'В первую неделю',st_m1:'В первый месяц',st_h1:'До середины курса',st_h2:'После середины',
course:'Курс',group:'Группа',groups:'Группы',teacher:'Учитель',student:'Студент',revenue:'Доход',expenses:'Расходы',
s_active:'Учится',s_finished:'Окончил',s_dropped:'Ушёл',debt:'Долг',all:'Все',search:'Поиск по имени или телефону',addStudent:'Студент',
first:'Имя',last:'Фамилия',patr:'Отчество',fullName:'Имя и фамилия',phone:'Телефон',parent:'Родитель',parentName:'Имя родителя',parentPhone:'Телефон родителя',parentAuto:'Имя родителя заполняется само по отчеству студента, можно исправить. Логин и пароль родителя создаются автоматически.',source:'Источник',status:'Статус',attendance:'Посещаемость',balance:'Баланс',date:'Дата',sum:'Сумма',note:'Комментарий',method:'Способ',category:'Категория',
save:'Сохранить',cancel:'Отмена',del:'Удалить',editHint:'Ошиблись? Нажмите «Изменить» или «Удалить» у записи — во вкладках «Оплаты», «Приходы», «Расходы», «Вклады» или нажав на нужный день.',dayOpsHint:'Нажмите, чтобы увидеть и исправить записи за этот день',dayOpsH:'Записи за день',edit:'Изменить',close:'Закрыть',saved:'Сохранено',deleted:'Удалено',confirmDel:'Точно удалить?',confirmDelHint:'Это действие нельзя отменить.',yes:'Да, удалить',
enroll:'Записать в группу',discH:'Скидка',discPct:'Скидка, %',discWhy:'Причина скидки',dw_raffle:'Розыгрыш',dw_top:'Отличник',dw_other:'Другое',discScope:'Скидка действует',ds_all:'На весь курс',ds_first:'Только на 1-й месяц',discNote:'Комментарий (необязательно)',dcBase:'Обычная цена',dcMon:'мес',dcFirst:'1-й месяц',dcNext:'Следующие месяцы',dcTotal:'Итого за курс',dcSave:'Экономия',dcPay:'К оплате',dcNoStack:'Скидки не складываются: в 1-й месяц берётся самая выгодная цена (скидка открытия или эта).',dcPick:'Выберите группу — посчитаем сумму.',discEdit:'Скидка',discNone:'Без скидки (0%)',discChanged:'Скидка изменена — суммы пересчитаны.',markFin:'Окончил',markDrop:'Ушёл',restore:'Вернуть',reason:'Причина ухода',addPay:'Оплата',enrollments:'Обучение',payments:'Оплаты',avgGrade:'Средний балл',absences:'Пропуски',access:'Доступ в систему',sendAccess:'Отправить доступ',
why_price:'Дорого',why_time:'Нет времени',why_hard:'Сложно',why_far:'Далеко',why_move:'Переезд',why_other:'Другое',
src_insta:'Instagram',src_site:'Сайт',src_wa:'WhatsApp',src_friend:'Знакомые',src_event:'Воркшоп/событие',
newGroup:'Группа',name:'Название',days:'Дни',time:'Время',start:'Начало',room:'Аудитория',lessonsDone:'уроков проведено',
journalSub:'Выберите день урока: отметьте, кто был, и поставьте баллы за домашнее задание и активность',hwPart:'ДЗ',actPart:'Активность',total:'Итого',hwForLesson:'ДЗ к этому уроку',hwGot:'сдал',hwNo:'не сдал',noHwLesson:'К этому уроку не было ДЗ',scoreRule:'ДЗ до 50 + активность до 50 = балл урока из 100',allWere:'Все были',lessonNo:'Урок',marked:'Отмечено',notMarked:'Не отмечен',upcoming:'Будущий урок: отметки откроются в день урока',avgLesson:'Средний балл урока',lesson:'Урок',present:'Был',late:'Опоздал',absent:'Не был',excused:'Уваж.',grade:'Балл',overview:'Сводка',mark:'Отметка',lastLessons:'Последние уроки',
hwSub:'Задания, сдача и проверка',newHw:'Задание',title:'Название',desc:'Описание',due:'Срок',submitted:'Сдали',notSubmitted:'Не сдал',checked:'Проверено',submit:'Сдать',answer:'Ваш ответ',answerPh:'Напишите ответ, пояснение к работе или ссылку',attach:'Прикрепить файлы или фото',attachHint:'Фото, PDF, Word, презентации, архивы. Всего до 25 МБ',tooBig:'Файлы больше 25 МБ. Уменьшите или уберите часть.',needAnswer:'Напишите ответ или прикрепите файл',hwDone:'Сдано',hwLate:'Просрочено',hwOpen:'Нужно сдать',files:'Файлы',open:'Открыть',myAnswer:'Ваш ответ',
schedSub:'Занятия на неделю',today:'Сегодня',prevW:'← Неделя',nextW:'Неделя →',
leadsSub:'Заявки с сайта, Instagram и WhatsApp',l_new:'Новая',l_contacted:'Связались',l_trial:'Пробный урок',l_enrolled:'Записан',l_lost:'Отказ',newLead:'Заявка',toStudent:'Записать',
finSub:'Доходы, расходы и прибыль',paySub:'Приём оплат и должники',period:'Период',allTime:'Весь период',byCat:'Расходы по категориям',byCourse:'Прибыль по курсам',addExp:'Расход',payList:'Оплаты',expList:'Расходы',debtList:'Должники',todayPays:'Принято сегодня',monthPays:'Оплат за месяц',
d_offline:'Оффлайн-обучение',d_online:'Онлайн-курсы',d_merch:'Мерч и книги',d_agency:'Агентство',d_club:'Zihn Club',d_general:'Общее (весь центр)',dir:'Направление',spentBy:'Кто потратил (покупал)',paidFrom:'Чьи деньги',pf_cash:'Касса центра (из доходов)',pf_own:'Свои деньги: ',pf_held:'Из вкладов, которые на руках у того, кто тратил',pfCashS:'Касса',expHint:'Пример: Шукрулло дал вам 500 сом., вы купили баннер → «Кто потратил»: вы, «Чьи деньги»: Шукрулло. Это сразу засчитается как его вклад — отдельно добавлять не нужно.',whatFor:'На что потратили',addContrib:'Вклад',contribH:'Вклады: кто сколько вложил',contribSub:'Деньги руководителей в центр — считаются отдельно от доходов',cBy:'Кто вложил',cByOther:'Другой человек',cByName:'Имя (если другой человек)',cTo:'Куда / кому передал',cTo_cash:'В кассу центра',cTo_user:'Передал: ',contribHint:'Добавляйте вклад, когда деньги дали заранее (в кассу или кому-то на руки). Если человек сам оплатил покупку — не добавляйте вклад, а в расходе выберите его в поле «Чьи деньги».',gave:'Дал деньгами',spentOwn:'Оплатил сам',invested:'Итого вложил',spent2:'Потратил (покупал)',onHands:'На руках сейчас',investedTotal:'Вложено',contribList:'Вклады',person:'Человек',byDir:'По направлениям',byDirSub:'Доход, расход и прибыль каждого направления',perD1:'Сегодня',noContrib:'Вкладов пока нет',
n_partner:'Отчёт партнёру',n_msgs:'Сообщения',r_partner:'Партнёр (просмотр)',rd_partner:'Только просмотр: доход, расходы и прибыль оффлайн-обучения и доля партнёра. Ничего не может менять, не видит учеников, онлайн-курсы, мерч и агентство.',
ptSub:'Оффлайн-обучение: ученики, оплаты за курсы и все расходы центра. Онлайн-курсы, агентство и мерч сюда не входят.',ptPreview:'Так этот отчёт видит партнёр: ученики (только количество, без имён), оплаты учеников за курсы и все расходы центра, кроме направлений «Онлайн-курсы», «Агентство» и «Мерч и книги».',ptStud:'Учатся сейчас',docH:'Договор',docSub:'PDF, скан или фото договора. Видят только руководители, бухгалтер и партнёр.',docNone:'Договор пока не прикреплён',docAdd:'Прикрепить договор',docOpen:'Открыть',docUping:'Загружаем…',docBig:'Файл больше 10 МБ — сожмите или разделите',docType:'Можно только PDF или фото',docDone:'Договор прикреплён',docLoad:'Загрузка…',docPopup:'Разрешите всплывающие окна, чтобы открыть файл',ptNew:'Новых записей',ptFin:'Окончили курс',ptStudSub:'Только количество, без имён',ptRev:'Доход (оплаты учеников)',ptExp:'Расходы',ptNet:'Чистая прибыль',ptShare:'Доля партнёра',ptOurs:'Остаётся Zihn AI',ptOfProfit:'от чистой прибыли',ptOfRev:'от дохода',ptSet:'Условия договора',ptPct:'Доля партнёра, %',ptBase:'Процент считается',ptName:'Название партнёра (центра)',ptNoSet:'Долю укажите в «Условиях договора»',ptLoss:'В этом периоде расходы больше дохода — доля партнёра 0.',ptExpList:'Расходы: на что потратили',ptRevC:'Доход по курсам',ptExpC:'Расходы по категориям',ptRO:'Только просмотр',ptCalc:'Как считается',ptCalcT:'Доход − Расходы = Чистая прибыль. Доля партнёра = {p}% {b}. Остаток — Zihn AI.',c_rent:'Аренда',c_salary:'Зарплата',c_ads:'Реклама',c_print:'Печать',c_merch:'Мерч',c_equip:'Техника',c_util:'Коммунальные',c_other:'Прочее',
m_cash:'Наличные',m_alif:'Алиф',m_eskhata:'Эсхата',
coursesSub:'Курсы, длительность и цена в месяц',addCourse:'Курс',price:'Цена в месяц',firstPrice:'1-й месяц (скидка)',firstHint:'Скидка на первый месяц. Действует для новых записей, у уже записанных цена не меняется. Оставьте пустым, если скидки нет.',firstMonth:'1-й месяц',nextMonths:'дальше',months:'Месяцев',cat:'Направление',color:'Цвет',
contentSub:'Новости, вакансии и отклики на сайте',news:'Новости',jobs:'Вакансии',apps:'Отклики',text:'Текст',addNews:'Новость',addJob:'Вакансия',cv:'Резюме',
staffSub:'Кто работает в центре и что ему доступно',role:'Роль',addUser:'Сотрудник',resetPass:'Новый пароль',loginTaken:'Такой логин уже есть',loginAuto:'Логин создаётся из имени латиницей, можно изменить.',passAuto:'Пароль создаётся автоматически.',
rd_director:'Всё: финансы, сотрудники, курсы, изменение и удаление любых данных',rd_admin:'Заявки, запись студентов, группы, расписание, приём оплат',rd_teacher:'Свои группы: посещаемость, баллы, домашние задания, расписание',
setSub:'Язык, пароль и данные',syncH:'Заявки с сайта',syncOn:'Заявки с сайта приходят сюда автоматически, проверка каждую минуту. Введите ключ сотрудников (zihn-staff-…).',syncOff:'Онлайн-база ещё не подключена: заявки с сайта пока приходят в WhatsApp. Настройка описана в файле SETUP.md.',staffKey:'Ключ сотрудников',syncNow:'Сохранить и проверить',syncLast:'Последняя проверка',syncNone:'Новых заявок нет',language:'Язык',toSite:'На сайт',n_online:'Онлайн-курсы',olSub:'Платформа Zihn Online: покупки, проекты, курсы, ученики и рейтинг',olOpen:'Открыть платформу',olOffline:'Онлайн-курсы работают, когда система открыта через онлайн-базу (на сайте).',
olT_orders:'Покупки',olT_projects:'Проекты',olT_courses:'Курсы и уроки',olT_users:'Ученики',olT_top:'Рейтинг и статистика',olT_set:'Оплата',
olNewOrders:'Новые покупки',olReview:'Проекты на проверке',olStudents:'Учеников',olRevenue:'Выручка онлайн',olCerts:'Сертификатов',
olReceipt:'Чек',olApprove:'Подтвердить',olReject:'Отклонить',olApproved:'Доступ открыт · приход записан в финансы',olRejected:'Покупка отклонена',olNoOrders:'Покупок пока нет',
olProjLink:'Работа',olScore:'Балл (0–100)',olFeedback:'Комментарий ученику',olAccept:'Принять и оценить',olRework:'На доработку',olNoProj:'Проектов пока нет',olCertIssued:'Сертификат выдан',
olAddCourse:'Курс',olEdit:'Изменить',olPub:'Опубликован',olDraft:'Черновик',olLessons:'Уроки',olMain:'Основное',olFolder:'Курс — это папка: сначала заполните название и цену, затем справа добавляйте уроки (видео + тест) по порядку. Скидка: укажите «Старую цену» — на платформе она будет зачёркнута.',olTitle:'Название',olShort:'Коротко (для карточки)',olDesc:'Описание курса',olLDesc:'Описание урока (под видео)',olPrice:'Цена, сом.',olOld:'Старая цена (зачёркнутая)',olColor:'Цвет обложки',olCover:'Обложка (картинка)',olProject:'Задание итогового проекта',olSort:'Порядок',olSaveCourse:'Сохранить курс',olDelCourse:'Удалить курс',olBack:'К списку курсов',
olAddLesson:'Урок',olLesson:'Урок',olDur:'Длительность, мин',olVideo:'Видео: ссылка YouTube, Bunny или mp4',olOwnH:'Видео урока',olOwnUp:'Загрузить видео с компьютера',olOwnRep:'Заменить видео',olOwnRm:'Убрать видео',olOwnOk:'загружено в закрытое хранилище',olOwnHint:'Видео хранится в закрытом хранилище Zihn и открывается только купившему ученику по временной ссылке. MP4, WebM или MOV. На бесплатном тарифе Supabase — до 50 МБ на одно видео.',olOwnBig:'Файл больше 50 МБ: на бесплатном тарифе Supabase он не загрузится. Сожмите видео (например, в HandBrake) или перейдите на тариф Pro.',olOwnOr:'или вставьте ссылку (YouTube, Bunny)',olUploading:'Загрузка видео',olUpFail:'Видео не загрузилось',olUpWait:'Дождитесь окончания загрузки видео',olVideoBad:'Не удалось распознать ссылку на видео',olFree:'Бесплатный пробный урок',olQuiz:'Тест после урока',olAddQ:'Вопрос',olQ:'Вопрос',olOpt:'Вариант',olRight:'верный',olNoVideo:'нет видео',olQuizHint:'Отметьте верный ответ кружком. Пустые варианты не сохраняются. Нужно 2–4 варианта.',olNeedRight:'В каждом вопросе отметьте верный ответ',olSaved:'Курс сохранён',olEmptyTitle:'Напишите название курса',
olGrant:'Дать доступ',olBlock:'Заблокировать',olUnblock:'Разблокировать',olResetPw:'Новый пароль',olNoUsers:'Учеников пока нет',olProgress:'Прогресс',olHard:'Трудные уроки',olHardSub:'Где ученикам сложнее всего: больше попыток и ниже балл',olTries:'попыток',olPayText:'Реквизиты и инструкция для оплаты (RU)',olPayTextTj:'Реквизиты и инструкция для оплаты (TJ)',olCertMin:'Минимум для сертификата (из 100)',olWTests:'Доля тестов в итоге, %',olTriesN:'Попыток на каждый тест',olRuleP:'Итог = тесты × доля тестов + проект × остальное. Пример: тесты 70, проект 80, доля 50% → итог 75. Порога на тестах нет: после ответа открывается следующий урок.',olTotal:'Итог',olWillCert:'будет сертификат',olNoCert:'без сертификата',olGraded:'Оценено',olNoCertMsg:'Итог меньше минимума — сертификат не выдан',olTestsS:'Тесты',olProjS:'Проект',olCard:'Оплата картой онлайн подключится после договора с банком.',olCourse:'Курс',r_accountant:'Бухгалтер',rd_accountant:'Финансы: приходы, расходы, оплаты, заказы и отчёты',n_activity:'Журнал действий',actSub:'Кто из сотрудников что добавил, изменил или удалил — по каждой записи',a_add:'Добавил(а)',a_upd:'Изменил(а)',a_del:'Удалил(а)',actWho:'Сотрудник',actWhat:'Что',actWhen:'Когда',actMore:'Показать ещё',actAll:'Все сотрудники',actToday:'Сегодня действий',actOffline:'Журнал действий доступен, когда система работает через онлайн-базу.',actNone:'Пока нет действий.',actSys:'Система',per7:'Последние 7 дней',per30:'Последние 30 дней',perY:'Год',insH:'Где больше',insInc:'Больше всего прихода',insExp:'Больше всего расхода',insCourse:'Самый прибыльный курс',insLoss:'Курс в минусе',insDay:'Лучший день',insTrend:'По сравнению с прошлым периодом',insUp:'приход вырос на',insDown:'приход снизился на',insXUp:'расход вырос на',insXDown:'расход снизился на',brCmp:'Сравнение филиалов',brBest:'Самый прибыльный филиал',snapH:'Ежедневные копии базы',snapP:'База каждую ночь сама сохраняет полную копию: копии за последние 30 дней и копию на 1-е число каждого месяца — без срока. Любую можно скачать.',snapDl:'Скачать',addInc:'Приход',incCat:'Источник',s_courses2:'Оплаты за курсы',s_shop2:'Магазин (заказы с сайта)',i_online:'Онлайн-курсы',i_agency:'Агентство (услуги)',i_smm:'SMM',i_club:'Клуб',i_event:'Мероприятия',i_other:'Прочий доход',daysH:'Приход и расход по дням',daysSub:'Каждый день месяца: сколько пришло и сколько ушло',inc:'Приход',exp1:'Расход',net:'Итог',today:'Сегодня',bySrc:'Откуда больше приходит',bySrcSub:'Приход по источникам',topExpH:'Куда больше уходит',dayList:'По дням',incList:'Приходы',bestDay:'Лучший день',worstDay:'Самый затратный день',noDays:'В этом месяце пока нет приходов и расходов.',pickMonth:'Выберите месяц, чтобы увидеть дни',n_orders:'Заказы',ordersSub:'Заказы книг и мерча с сайта: проверьте оплату и выдайте заказ',o_new:'Новый',o_paid:'Оплачен',o_done:'Выдан',o_cancel:'Отменён',items:'Товары',delivery:'Доставка',payWay:'Оплата',client:'Клиент',noOrders:'Заказов пока нет. Когда на сайте оформят заказ, он сразу появится здесь.',newOrders:'Новые заказы с сайта: ',newApps:'Новые отклики на вакансии: ',archH:'Полный архив из базы',archP:'Все записи за всё время, включая удалённые, а также все заявки, заказы и отклики с сайта. Сохраните файл на компьютер или Google Диск. Рекомендуем раз в месяц.',archBtn:'Скачать полный архив',archOld:'Давно не скачивали архив данных. Сохраните копию на компьютер — это займёт 10 секунд.',archLast:'Последний архив',writeCl:'Написать клиенту',netOn:'Онлайн',netOff:'Нет связи',netSync:'Сохраняется…',sessEnd:'Сеанс закончился, войдите снова',photo:'Фото',photoOpt:'Фото (необязательно)',upPhoto:'Загрузить фото',chPhoto:'Сменить фото',rmPhoto:'Убрать фото',photoHint:'Подойдёт любое фото с телефона: оно само обрежется в круг.',leadKeyH:'Подключите заявки с сайта',leadKeyP:'Заявки с сайта уже сохраняются в базе. Чтобы они появлялись здесь, один раз введите ключ сотрудников на этом устройстве.',leadKeyBtn:'Подключить',leadsOn:'Заявки с сайта подключены, проверка каждую минуту',refresh:'Обновить',leadsOff:'Заявки с сайта появятся здесь, когда система открыта по адресу сайта (GitHub Pages или ваш домен).',backSite:'Вернуться на сайт Zihn AI',myPass:'Сменить пароль',profile:'Мой профиль',profSub:'Имя, телефон и логин. Логин пишется латиницей, без пробелов.',regH:'Регистрация руководителя',regSub:'Впишите свои данные и придумайте свой логин и пароль, как у других сотрудников. Временный пароль после этого перестанет работать.',regBtn:'Зарегистрироваться',later:'Позже',badLg:'Логин: латинские буквы, цифры и точка, от 3 символов',myId:'Мой ID',idLogin:'Ваш ID — это и ваш логин для входа',passAgain:'Повторите пароль',passDiff:'Пароли не совпадают',curPass:'Текущий пароль',newPass:'Новый пароль',badCur:'Текущий пароль неверный',badNew:'Пароль не подходит под правила',pr_len:'Не меньше 6 символов',pr_up:'Хотя бы одна большая буква',pr_low:'Хотя бы одна маленькая буква',pr_dig:'Хотя бы одна цифра',backup:'Резервная копия',exportJ:'Скачать копию',importJ:'Загрузить копию',copyJ:'Скопировать данные',resetDemo:'Вернуть демо-данные',clearAll:'Очистить и начать работу',clearHint:'Удалит все демо-данные. Останется вход руководителя: rahbar / Zihn2026. Сразу смените пароль.',dataNote:'Сейчас данные хранятся в этом браузере. Чтобы учителя, студенты и родители входили со своих телефонов, систему подключают к онлайн-базе (следующий этап).',
credTitle:'Доступ готов',credSub:'Отправьте логин и пароль человеку. После входа он сам сменит пароль в настройках.',sendWa:'WhatsApp',sendSms:'SMS',copy:'Копировать текст',copied:'Скопировано',noPhone:'Телефон не указан: скопируйте текст и отправьте сами',
hello:'Салом',myAtt:'Посещаемость',myAbs:'Пропуски',myAvg:'Средний балл',myPay:'Оплата',nextLessons:'Ближайшие занятия',recentGrades:'Последние оценки',hwToDo:'Задания к сдаче',childOf:'Ребёнок',readOnly:'Только просмотр',
pay_ok:'Оплачено',pay_soon:'Скоро оплата',pay_over:'Просрочено',pay_done:'Курс оплачен',pay_closed:'Закрыто',nextPay:'Следующая оплата',payUntil:'до',overdueSince:'срок был',monthsPaid:'Оплачено месяцев',noDebt:'Долгов нет',perMonth:'мес.',
none:'Пока пусто',login2:'Логин',pass2:'Пароль',
msgHi:'Салом',msgReg:'Вас зарегистрировали в системе ИИ-центра Zihn AI.',msgRole:'Роль',msgChild:'Здесь вы видите оценки, пропуски, расписание и оплату вашего ребёнка',msgLink:'Вход',msgChange:'После входа смените пароль в разделе «Настройки».'
},tj:{
rp:{sub:'Ҳисоботи расмӣ барои давра: чоп кунед ё ҳамчун PDF нигоҳ доред',p_day:'Рӯз',p_week:'Ҳафта',p_month:'Моҳ',p_q:'3 моҳ',p_h:'6 моҳ',p_year:'Сол',end:'То сана',print:'Чоп кардан',pdf:'Ҳамчун PDF',pdfHint:'Дар равзанаи чоп «Save as PDF»-ро интихоб кунед. Агар дар пешнамоиш чоп кушода нашавад, системаро аз пайванди GitHub Pages кушоед.',sections:'Қисмҳо',title:'Ҳисобот дар бораи фаъолияти марказ',center:'Маркази зеҳни сунъии Zihn AI · Истаравшан',period:'Давра',made:'Сохта шуд',by:'Тартиб дод',no:'Рақами сабт',s1:'Нишондиҳандаҳои умумӣ',s2:'Донишҷӯён',s3:'Ҳозиршавӣ ва пешрафт',s4:'Молия',s5:'Қарздорон ба санаи ҳисобот',s6:'Аризаҳо',activeEnd:'Дар охири давра таҳсил мекунанд',newEnr:'Сабтҳои нав',fin:'Хатм карданд',drop:'Рафтанд',rev:'Даромад',exp:'Хароҷот',profit:'Фоида',debt:'Қарзи донишҷӯён',leads:'Аризаҳо',conv:'Аз аризаҳо сабт шуданд',att:'Ҳозиршавӣ',avg:'Холи миёна',lessons:'Дарсҳои гузашта',studs:'Донишҷӯён',newList:'Сабтҳои нав',finList:'Курсро хатм карданд',dropList:'Аз курс рафтанд',stage:'Марҳила',reason:'Сабаб',byCourse:'Даромад ва хароҷот аз рӯи курсҳо',byMethod:'Пардохтҳо аз рӯи усул',byCat:'Хароҷот аз рӯи категория',payList:'Пардохтҳо дар давра',expList:'Хароҷот дар давра',total:'Ҳамагӣ',byStatus:'Аз рӯи ҳолат',bySource:'Аз рӯи манбаъ',sign1:'Роҳбар',sign2:'Маъмур',signDate:'Сана',page:'Ҳуҷҷат дар системаи Zihn AI сохта шудааст',none:'Дар давра сабт нест'},lTitle:'Системаи идоракунии марказ',lSub:'Донишҷӯён, гурӯҳҳо, ҳозиршавӣ, баҳо, вазифаи хонагӣ ва пардохт дар як ҷо. Ҳар кас вуруд ва қисмҳои худро дорад.',lH:'Вуруд',login:'Логин',pass:'Парол',enter:'Ворид шудан',demoAcc:'Вурудҳои намунавӣ (парол Zihn2026):',badLogin:'Логин ё парол нодуруст аст',logout:'Баромадан',
r_director:'Роҳбар',r_admin:'Маъмур',r_teacher:'Омӯзгор',r_student:'Донишҷӯ',r_parent:'Волидайн',
n_reports:'Ҳисоботҳо',n_dash:'Шарҳ',n_leads:'Аризаҳо',n_students:'Донишҷӯён',n_groups:'Гурӯҳҳо',n_courses:'Курсҳо ва нарх',n_journal:'Журнал',n_homework:'Вазифаи хонагӣ',n_schedule:'Ҷадвал',n_finance:'Молия',n_payments:'Пардохтҳо',n_content:'Сайт',n_staff:'Кормандон',n_settings:'Профил',n_me:'Асосӣ',n_mygrades:'Баҳоҳо',n_myhw:'Вазифаҳо',n_mygroups:'Гурӯҳҳои ман',
demoBar:'Ҳоло маълумоти намунавӣ кушода аст. Ҳамаашро санҷед ва пеш аз кори воқеӣ онро дар танзимот тоза кунед.',toSettings:'Танзимот',
dashSub:'Рақамҳои асосии марказ',active:'Ҳоло таҳсил мекунанд',finished:'Хатм карданд',dropped:'Рафтанд',retention:'То охир мерасанд',revMonth:'Даромади моҳ',expMonth:'Хароҷоти моҳ',profit:'Фоида',debts:'Қарзи донишҷӯён',newLeads:'Аризаҳои нав',conv:'табдил',margin:'фоиданокӣ',
chRev:'Даромад ва хароҷот',chRevSub:'6 моҳи охир',income:'Даромад',expense:'Хароҷот',chDrop:'Донишҷӯён кай мераванд',chDropSub:'Марҳилаи курс ҳангоми рафтан',chWhy:'Чаро мераванд',chCourse:'Аз рӯи курсҳо',attG:'Ҳозиршавӣ аз рӯи гурӯҳҳо',
st_w1:'Дар ҳафтаи аввал',st_m1:'Дар моҳи аввал',st_h1:'То нимаи курс',st_h2:'Баъд аз нимаи курс',
course:'Курс',group:'Гурӯҳ',groups:'Гурӯҳҳо',teacher:'Омӯзгор',student:'Донишҷӯ',revenue:'Даромад',expenses:'Хароҷот',
s_active:'Таҳсил мекунад',s_finished:'Хатм кард',s_dropped:'Рафт',debt:'Қарз',all:'Ҳама',search:'Ҷустуҷӯ аз рӯи ном ё телефон',addStudent:'Донишҷӯ',
first:'Ном',last:'Насаб',patr:'Номи падар',fullName:'Ному насаб',phone:'Телефон',parent:'Волидайн',parentName:'Номи волидайн',parentPhone:'Телефони волидайн',parentAuto:'Номи волидайн аз рӯи номи падари донишҷӯ худкор пур мешавад, тағйир додан мумкин. Логин ва пароли волидайн худкор сохта мешаванд.',source:'Манбаъ',status:'Ҳолат',attendance:'Ҳозиршавӣ',balance:'Баланс',date:'Сана',sum:'Маблағ',note:'Шарҳ',method:'Усул',category:'Категория',
save:'Нигоҳ доштан',cancel:'Бекор',del:'Нест кардан',editHint:'Хато кардед? Дар назди сабт «Иваз кардан» ё «Нест кардан»-ро пахш кунед — дар бахшҳои «Пардохтҳо», «Даромадҳо», «Хароҷот», «Саҳмҳо» ё рӯзи лозимиро пахш карда.',dayOpsHint:'Пахш кунед, то сабтҳои ин рӯзро бинед ва ислоҳ кунед',dayOpsH:'Сабтҳои рӯз',edit:'Тағйир',close:'Пӯшидан',saved:'Нигоҳ дошта шуд',deleted:'Нест шуд',confirmDel:'Дар ҳақиқат нест кунем?',confirmDelHint:'Ин амалро баргардондан ғайриимкон аст.',yes:'Ҳа, нест кун',
enroll:'Ба гурӯҳ сабт кардан',discH:'Тахфиф',discPct:'Тахфиф, %',discWhy:'Сабаби тахфиф',dw_raffle:'Қуръакашӣ',dw_top:'Аълохон',dw_other:'Дигар',discScope:'Тахфиф амал мекунад',ds_all:'Ба тамоми курс',ds_first:'Танҳо ба моҳи 1',discNote:'Шарҳ (ихтиёрӣ)',dcBase:'Нархи муқаррарӣ',dcMon:'моҳ',dcFirst:'Моҳи 1',dcNext:'Моҳҳои баъдӣ',dcTotal:'Ҳамагӣ барои курс',dcSave:'Сарфа',dcPay:'Барои пардохт',dcNoStack:'Тахфифҳо ҷамъ намешаванд: дар моҳи 1 нархи аз ҳама арзон гирифта мешавад (тахфифи кушодашавӣ ё ҳамин).',dcPick:'Гурӯҳро интихоб кунед — маблағро ҳисоб мекунем.',discEdit:'Тахфиф',discNone:'Бе тахфиф (0%)',discChanged:'Тахфиф иваз шуд — маблағҳо аз нав ҳисоб шуданд.',markFin:'Хатм кард',markDrop:'Рафт',restore:'Баргардондан',reason:'Сабаби рафтан',addPay:'Пардохт',enrollments:'Таҳсил',payments:'Пардохтҳо',avgGrade:'Холи миёна',absences:'Ғоибиҳо',access:'Дастрасӣ ба система',sendAccess:'Фиристодани дастрасӣ',
why_price:'Гарон',why_time:'Вақт нест',why_hard:'Душвор',why_far:'Дур',why_move:'Кӯчидан',why_other:'Дигар',
src_insta:'Instagram',src_site:'Сайт',src_wa:'WhatsApp',src_friend:'Шиносон',src_event:'Воркшоп/чорабинӣ',
newGroup:'Гурӯҳ',name:'Ном',days:'Рӯзҳо',time:'Вақт',start:'Оғоз',room:'Синфхона',lessonsDone:'дарс гузашт',
journalSub:'Рӯзи дарсро интихоб кунед: қайд кунед, кӣ ҳозир буд, ва барои вазифаи хонагӣ ва фаъолнокӣ хол гузоред',hwPart:'Вазифа',actPart:'Фаъолнокӣ',total:'Ҳамагӣ',hwForLesson:'Вазифа ба ин дарс',hwGot:'супорид',hwNo:'насупорид',noHwLesson:'Ба ин дарс вазифа набуд',scoreRule:'Вазифа то 50 + фаъолнокӣ то 50 = холи дарс аз 100',allWere:'Ҳама ҳозир буданд',lessonNo:'Дарс',marked:'Қайд шуд',notMarked:'Қайд нашуд',upcoming:'Дарси оянда: қайдҳо дар рӯзи дарс кушода мешаванд',avgLesson:'Холи миёнаи дарс',lesson:'Дарс',present:'Ҳозир',late:'Дер омад',absent:'Ғоиб',excused:'Сабабнок',grade:'Хол',overview:'Ҷамъбаст',mark:'Қайд',lastLessons:'Дарсҳои охир',
hwSub:'Вазифаҳо, супоридан ва санҷиш',newHw:'Вазифа',title:'Номгӯй',desc:'Тавсиф',due:'Мӯҳлат',submitted:'Супориданд',notSubmitted:'Насупорид',checked:'Санҷида шуд',submit:'Супоридан',answer:'Ҷавоби шумо',answerPh:'Ҷавоб, шарҳ ба кор ё пайвандро нависед',attach:'Замимаи файл ё акс',attachHint:'Акс, PDF, Word, презентатсия, архив. Ҳамагӣ то 25 МБ',tooBig:'Файлҳо аз 25 МБ зиёданд. Кам кунед ё як қисмашро бардоред.',needAnswer:'Ҷавоб нависед ё файл замима кунед',hwDone:'Супорида шуд',hwLate:'Мӯҳлат гузашт',hwOpen:'Бояд супорид',files:'Файлҳо',open:'Кушодан',myAnswer:'Ҷавоби шумо',
schedSub:'Машғулиятҳои ҳафта',today:'Имрӯз',prevW:'← Ҳафта',nextW:'Ҳафта →',
leadsSub:'Аризаҳо аз сайт, Instagram ва WhatsApp',l_new:'Нав',l_contacted:'Тамос гирифтем',l_trial:'Дарси озмоишӣ',l_enrolled:'Сабт шуд',l_lost:'Рад',newLead:'Ариза',toStudent:'Сабт кардан',
finSub:'Даромад, хароҷот ва фоида',paySub:'Қабули пардохт ва қарздорон',period:'Давра',allTime:'Тамоми давра',byCat:'Хароҷот аз рӯи категория',byCourse:'Фоида аз рӯи курсҳо',addExp:'Хароҷот',payList:'Пардохтҳо',expList:'Хароҷотҳо',debtList:'Қарздорон',todayPays:'Имрӯз қабул шуд',monthPays:'Пардохтҳои моҳ',
d_offline:'Таҳсили офлайн',d_online:'Курсҳои онлайн',d_merch:'Мерч ва китобҳо',d_agency:'Агентӣ',d_club:'Zihn Club',d_general:'Умумӣ (тамоми марказ)',dir:'Самт',spentBy:'Кӣ харҷ кард (харид)',paidFrom:'Пули кӣ',pf_cash:'Хазинаи марказ (аз даромад)',pf_own:'Пули худ: ',pf_held:'Аз саҳмҳое, ки дар дасти харҷкунанда аст',pfCashS:'Хазина',expHint:'Мисол: Шукрулло ба шумо 500 сом. дод, шумо баннер харидед → «Кӣ харҷ кард»: шумо, «Пули кӣ»: Шукрулло. Ин дарҳол ҳамчун саҳми ӯ ҳисоб мешавад — алоҳида илова кардан лозим нест.',whatFor:'Ба чӣ харҷ шуд',addContrib:'Саҳм',contribH:'Саҳмҳо: кӣ чӣ қадар гузошт',contribSub:'Пули роҳбарон ба марказ — аз даромад алоҳида ҳисоб мешавад',cBy:'Кӣ гузошт',cByOther:'Шахси дигар',cByName:'Ном (агар шахси дигар бошад)',cTo:'Ба куҷо / ба кӣ дод',cTo_cash:'Ба хазинаи марказ',cTo_user:'Дод ба: ',contribHint:'Саҳмро вақте илова кунед, ки пул пешакӣ дода шуд (ба хазина ё ба дасти касе). Агар шахс худаш харидро пардохт карда бошад — саҳм илова накунед, дар хароҷот ӯро дар «Пули кӣ» интихоб кунед.',gave:'Бо пул дод',spentOwn:'Худаш пардохт',invested:'Ҳамагӣ гузошт',spent2:'Харҷ кард (харид)',onHands:'Ҳоло дар даст',investedTotal:'Гузошта шуд',contribList:'Саҳмҳо',person:'Шахс',byDir:'Аз рӯи самтҳо',byDirSub:'Даромад, хароҷот ва фоидаи ҳар самт',perD1:'Имрӯз',noContrib:'Ҳоло саҳм нест',
n_partner:'Ҳисобот ба шарик',n_msgs:'Паёмҳо',r_partner:'Шарик (танҳо дидан)',rd_partner:'Танҳо дидан: даромад, хароҷот ва фоидаи таҳсили офлайн ва ҳиссаи шарик. Ҳеҷ чизро иваз карда наметавонад, донишҷӯён, онлайн, мерч ва агентиро намебинад.',
ptSub:'Таҳсили офлайн: донишҷӯён, пардохт барои курсҳо ва ҳамаи хароҷоти марказ. Курсҳои онлайн, агентӣ ва мерч дохил намешаванд.',ptPreview:'Шарик ин ҳисоботро ҳамин тавр мебинад: донишҷӯён (танҳо шумора, бе ном), пардохтҳои донишҷӯён барои курсҳо ва ҳамаи хароҷоти марказ, ба ғайр аз самтҳои «Курсҳои онлайн», «Агентӣ» ва «Мерч ва китобҳо».',ptStud:'Ҳоло таҳсил мекунанд',docH:'Шартнома',docSub:'PDF, скан ё акси шартнома. Танҳо роҳбарон, муҳосиб ва шарик мебинанд.',docNone:'Шартнома ҳоло замима нашудааст',docAdd:'Замима кардани шартнома',docOpen:'Кушодан',docUping:'Бор мешавад…',docBig:'Файл аз 10 МБ калон аст — фишурда ё тақсим кунед',docType:'Танҳо PDF ё акс мумкин аст',docDone:'Шартнома замима шуд',docLoad:'Бор мешавад…',docPopup:'Барои кушодани файл равзанаҳои попапро иҷозат диҳед',ptNew:'Сабтҳои нав',ptFin:'Курсро хатм карданд',ptStudSub:'Танҳо шумора, бе ном',ptRev:'Даромад (пардохти донишҷӯён)',ptExp:'Хароҷот',ptNet:'Фоидаи соф',ptShare:'Ҳиссаи шарик',ptOurs:'Ба Zihn AI мемонад',ptOfProfit:'аз фоидаи соф',ptOfRev:'аз даромад',ptSet:'Шартҳои шартнома',ptPct:'Ҳиссаи шарик, %',ptBase:'Фоиз ҳисоб мешавад',ptName:'Номи шарик (марказ)',ptNoSet:'Ҳиссаро дар «Шартҳои шартнома» нишон диҳед',ptLoss:'Дар ин давра хароҷот аз даромад зиёд аст — ҳиссаи шарик 0.',ptExpList:'Хароҷот: ба чӣ харҷ шуд',ptRevC:'Даромад аз рӯи курсҳо',ptExpC:'Хароҷот аз рӯи категория',ptRO:'Танҳо дидан',ptCalc:'Чӣ тавр ҳисоб мешавад',ptCalcT:'Даромад − Хароҷот = Фоидаи соф. Ҳиссаи шарик = {p}% {b}. Боқимонда — Zihn AI.',c_rent:'Иҷора',c_salary:'Музди меҳнат',c_ads:'Реклама',c_print:'Чоп',c_merch:'Мерч',c_equip:'Техника',c_util:'Коммуналӣ',c_other:'Дигар',
m_cash:'Нақд',m_alif:'Алиф',m_eskhata:'Эсхата',
coursesSub:'Курсҳо, давомнокӣ ва нархи моҳона',addCourse:'Курс',price:'Нархи моҳона',firstPrice:'Моҳи 1 (тахфиф)',firstHint:'Тахфиф барои моҳи аввал. Барои сабтҳои нав амал мекунад, нархи сабтшудагон тағйир намеёбад. Агар тахфиф набошад, холӣ гузоред.',firstMonth:'Моҳи 1',nextMonths:'баъд',months:'Моҳ',cat:'Самт',color:'Ранг',
contentSub:'Хабарҳо, ҷойҳои корӣ ва аризаҳо дар сайт',news:'Хабарҳо',jobs:'Ҷойҳои корӣ',apps:'Аризаҳо',text:'Матн',addNews:'Хабар',addJob:'Ҷойи корӣ',cv:'Резюме',
staffSub:'Кӣ дар марказ кор мекунад ва ба чӣ дастрасӣ дорад',role:'Нақш',addUser:'Корманд',resetPass:'Пароли нав',loginTaken:'Чунин логин аллакай ҳаст',loginAuto:'Логин аз ном бо ҳарфҳои лотинӣ сохта мешавад, тағйир додан мумкин.',passAuto:'Парол худкор сохта мешавад.',
rd_director:'Ҳама чиз: молия, кормандон, курсҳо, тағйир ва нест кардани ҳар маълумот',rd_admin:'Аризаҳо, сабти донишҷӯён, гурӯҳҳо, ҷадвал, қабули пардохт',rd_teacher:'Гурӯҳҳои худ: ҳозиршавӣ, хол, вазифаи хонагӣ, ҷадвал',
setSub:'Забон, парол ва маълумот',syncH:'Аризаҳо аз сайт',syncOn:'Аризаҳо аз сайт ба ин ҷо худкор меоянд, санҷиш ҳар дақиқа. Staff-калидро аз танзимоти пойгоҳ ворид кунед.',syncOff:'Пойгоҳи онлайн ҳоло пайваст нашудааст: аризаҳо аз сайт ҳоло ба WhatsApp меоянд. Танзим дар файли SETUP.md навишта шудааст.',staffKey:'Калиди кормандон',syncNow:'Нигоҳ доштан ва санҷидан',syncLast:'Санҷиши охирин',syncNone:'Аризаи нав нест',language:'Забон',toSite:'Ба сомона',n_online:'Курсҳои онлайн',olSub:'Платформаи Zihn Online: харидҳо, лоиҳаҳо, курсҳо, хонандагон ва рейтинг',olOpen:'Кушодани платформа',olOffline:'Курсҳои онлайн вақте кор мекунанд, ки система тавассути пойгоҳи онлайн кушода шавад (дар сайт).',
olT_orders:'Харидҳо',olT_projects:'Лоиҳаҳо',olT_courses:'Курсҳо ва дарсҳо',olT_users:'Хонандагон',olT_top:'Рейтинг ва омор',olT_set:'Пардохт',
olNewOrders:'Харидҳои нав',olReview:'Лоиҳаҳо дар санҷиш',olStudents:'Хонандагон',olRevenue:'Даромади онлайн',olCerts:'Сертификатҳо',
olReceipt:'Чек',olApprove:'Тасдиқ',olReject:'Рад кардан',olApproved:'Дастрасӣ кушода шуд · даромад ба молия сабт шуд',olRejected:'Харид рад шуд',olNoOrders:'Ҳоло харид нест',
olProjLink:'Кор',olScore:'Баҳо (0–100)',olFeedback:'Шарҳ ба хонанда',olAccept:'Қабул ва баҳо додан',olRework:'Барои такмил',olNoProj:'Ҳоло лоиҳа нест',olCertIssued:'Сертификат дода шуд',
olAddCourse:'Курс',olEdit:'Тағйир',olPub:'Нашр шуд',olDraft:'Сиёҳнавис',olLessons:'Дарсҳо',olMain:'Асосӣ',olFolder:'Курс — ин папка аст: аввал ном ва нархро пур кунед, баъд аз тарафи рост дарсҳоро (видео + тест) бо тартиб илова кунед. Тахфиф: «Нархи пешина»-ро нависед — дар платформа хат зада мешавад.',olTitle:'Ном',olShort:'Мухтасар (барои корт)',olDesc:'Тавсифи курс',olLDesc:'Тавсифи дарс (зери видео)',olPrice:'Нарх, сом.',olOld:'Нархи пешина',olColor:'Ранги муқова',olCover:'Муқова (расм)',olProject:'Супориши лоиҳаи ниҳоӣ',olSort:'Тартиб',olSaveCourse:'Нигоҳ доштани курс',olDelCourse:'Нест кардани курс',olBack:'Ба рӯйхати курсҳо',
olAddLesson:'Дарс',olLesson:'Дарс',olDur:'Давомнокӣ, дақ',olVideo:'Видео: пайванди YouTube, Bunny ё mp4',olOwnH:'Видеои дарс',olOwnUp:'Боргузории видео аз компютер',olOwnRep:'Иваз кардани видео',olOwnRm:'Хориҷ кардани видео',olOwnOk:'ба анбори пӯшида бор шуд',olOwnHint:'Видео дар анбори пӯшидаи Zihn нигоҳ дошта мешавад ва танҳо ба хонандаи харидор бо пайванди муваққатӣ кушода мешавад. MP4, WebM ё MOV. Дар тарифи ройгони Supabase — то 50 МБ барои як видео.',olOwnBig:'Файл аз 50 МБ калон аст: дар тарифи ройгони Supabase бор намешавад. Видеоро фишурда кунед (масалан, дар HandBrake) ё ба тарифи Pro гузаред.',olOwnOr:'ё пайвандро гузоред (YouTube, Bunny)',olUploading:'Боргузории видео',olUpFail:'Видео бор нашуд',olUpWait:'То анҷоми боргузории видео интизор шавед',olVideoBad:'Пайванди видеоро шинохта нашуд',olFree:'Дарси озмоишии ройгон',olQuiz:'Тест баъд аз дарс',olAddQ:'Савол',olQ:'Савол',olOpt:'Вариант',olRight:'дуруст',olNoVideo:'видео нест',olQuizHint:'Ҷавоби дурустро бо доира қайд кунед. Вариантҳои холӣ нигоҳ дошта намешаванд. 2–4 вариант лозим.',olNeedRight:'Дар ҳар савол ҷавоби дурустро қайд кунед',olSaved:'Курс нигоҳ дошта шуд',olEmptyTitle:'Номи курсро нависед',
olGrant:'Додани дастрасӣ',olBlock:'Бастан',olUnblock:'Кушодан',olResetPw:'Пароли нав',olNoUsers:'Ҳоло хонанда нест',olProgress:'Пешрафт',olHard:'Дарсҳои душвор',olHardSub:'Ки дар куҷо барои хонандагон душвортар аст: кӯшиш зиёд, баҳо паст',olTries:'кӯшиш',olPayText:'Реквизитҳо ва дастур барои пардохт (RU)',olPayTextTj:'Реквизитҳо ва дастур барои пардохт (TJ)',olCertMin:'Ҳадди ақал барои сертификат (аз 100)',olWTests:'Ҳиссаи тестҳо дар ҷамъ, %',olTriesN:'Кӯшишҳо барои ҳар тест',olRuleP:'Ҷамъ = тестҳо × ҳиссаи тестҳо + лоиҳа × боқимонда. Мисол: тестҳо 70, лоиҳа 80, ҳисса 50% → ҷамъ 75. Дар тестҳо ҳадд нест: баъд аз ҷавоб дарси навбатӣ кушода мешавад.',olTotal:'Ҷамъ',olWillCert:'сертификат мешавад',olNoCert:'бе сертификат',olGraded:'Баҳо гузошта шуд',olNoCertMsg:'Ҷамъ аз ҳадди ақал кам — сертификат дода нашуд',olTestsS:'Тестҳо',olProjS:'Лоиҳа',olCard:'Пардохт бо корт баъд аз шартнома бо бонк пайваст мешавад.',olCourse:'Курс',r_accountant:'Муҳосиб',rd_accountant:'Молия: даромад, хароҷот, пардохтҳо, фармоишҳо ва ҳисоботҳо',n_activity:'Сабти амалҳо',actSub:'Кадом корманд чӣ илова, тағйир ё нест кард — барои ҳар сабт',a_add:'Илова кард',a_upd:'Тағйир дод',a_del:'Нест кард',actWho:'Корманд',actWhat:'Чӣ',actWhen:'Кай',actMore:'Боз нишон додан',actAll:'Ҳамаи кормандон',actToday:'Амалҳои имрӯз',actOffline:'Сабти амалҳо вақте дастрас аст, ки система тавассути пойгоҳи онлайн кор мекунад.',actNone:'Ҳоло амал нест.',actSys:'Система',per7:'7 рӯзи охир',per30:'30 рӯзи охир',perY:'Сол',insH:'Дар куҷо бештар',insInc:'Даромади бештар',insExp:'Хароҷоти бештар',insCourse:'Курси сердаромадтарин',insLoss:'Курс дар зарар',insDay:'Рӯзи беҳтарин',insTrend:'Нисбат ба давраи гузашта',insUp:'даромад афзуд ба',insDown:'даромад кам шуд ба',insXUp:'хароҷот афзуд ба',insXDown:'хароҷот кам шуд ба',brCmp:'Муқоисаи филиалҳо',brBest:'Филиали сердаромадтарин',snapH:'Нусхаҳои ҳаррӯзаи пойгоҳ',snapP:'Пойгоҳ ҳар шаб нусхаи пурраро худаш нигоҳ медорад: нусхаҳои 30 рӯзи охир ва нусха барои 1-уми ҳар моҳ — бемуҳлат. Ҳар яктаро боргирӣ кардан мумкин.',snapDl:'Боргирӣ',addInc:'Даромад',incCat:'Манбаъ',s_courses2:'Пардохт барои курсҳо',s_shop2:'Мағоза (фармоишҳо аз сайт)',i_online:'Курсҳои онлайн',i_agency:'Агентӣ (хизматрасонӣ)',i_smm:'SMM',i_club:'Клуб',i_event:'Чорабиниҳо',i_other:'Даромади дигар',daysH:'Даромад ва хароҷот аз рӯи рӯзҳо',daysSub:'Ҳар рӯзи моҳ: чӣ қадар омад ва чӣ қадар рафт',inc:'Даромад',exp1:'Хароҷот',net:'Натиҷа',today:'Имрӯз',bySrc:'Аз куҷо бештар меояд',bySrcSub:'Даромад аз рӯи манбаъ',topExpH:'Ба куҷо бештар меравад',dayList:'Аз рӯи рӯзҳо',incList:'Даромадҳо',bestDay:'Рӯзи беҳтарин',worstDay:'Рӯзи серхарҷтарин',noDays:'Дар ин моҳ ҳоло даромад ва хароҷот нест.',pickMonth:'Моҳро интихоб кунед, то рӯзҳоро бинед',n_orders:'Фармоишҳо',ordersSub:'Фармоиши китобҳо ва мерч аз сайт: пардохтро санҷед ва фармоишро супоред',o_new:'Нав',o_paid:'Пардохт шуд',o_done:'Супорида шуд',o_cancel:'Бекор шуд',items:'Молҳо',delivery:'Расонидан',payWay:'Пардохт',client:'Мизоҷ',noOrders:'Ҳоло фармоиш нест. Вақте ки дар сайт фармоиш медиҳанд, фавран дар ин ҷо пайдо мешавад.',newOrders:'Фармоишҳои нав аз сайт: ',newApps:'Аризаҳои нав ба ҷойи корӣ: ',archH:'Бойгонии пурра аз пойгоҳ',archP:'Ҳамаи сабтҳо барои тамоми вақт, аз ҷумла нестшуда, инчунин ҳамаи аризаҳо, фармоишҳо ва аризаҳои корӣ аз сайт. Файлро дар компютер ё Google Drive нигоҳ доред. Тавсия: моҳе як бор.',archBtn:'Боргирии бойгонии пурра',archOld:'Кайҳо бойгонии маълумот боргирӣ нашудааст. Нусхаро дар компютер нигоҳ доред — 10 сония вақт мегирад.',archLast:'Бойгонии охирин',writeCl:'Ба мизоҷ навиштан',netOn:'Онлайн',netOff:'Пайваст нест',netSync:'Нигоҳ дошта мешавад…',sessEnd:'Сеанс ба охир расид, аз нав ворид шавед',photo:'Сурат',photoOpt:'Сурат (ихтиёрӣ)',upPhoto:'Боркунии сурат',chPhoto:'Иваз кардани сурат',rmPhoto:'Хориҷ кардани сурат',photoHint:'Ҳар сурати телефон мувофиқ аст: худаш ба доира бурида мешавад.',leadKeyH:'Аризаҳоро аз сайт пайваст кунед',leadKeyP:'Аризаҳо аз сайт аллакай дар пойгоҳ нигоҳ дошта мешаванд. Барои дар ин ҷо пайдо шудан, як бор калиди кормандонро дар ин дастгоҳ ворид кунед.',leadKeyBtn:'Пайваст кардан',leadsOn:'Аризаҳо аз сайт пайваст шудаанд, санҷиш ҳар дақиқа',refresh:'Навсозӣ',leadsOff:'Аризаҳо аз сайт вақте пайдо мешаванд, ки система аз суроғаи сайт (GitHub Pages ё домени шумо) кушода шавад.',backSite:'Бозгашт ба сомонаи Zihn AI',myPass:'Иваз кардани парол',profile:'Профили ман',profSub:'Ном, телефон ва логин. Логин бо ҳарфҳои лотинӣ, бе фосила навишта мешавад.',regH:'Бақайдгирии роҳбар',regSub:'Маълумоти худро нависед ва мисли дигар кормандон логин ва пароли худро гузоред. Пароли муваққатӣ баъд аз ин кор намекунад.',regBtn:'Ба қайд гирифтан',later:'Баъдтар',badLg:'Логин: ҳарфҳои лотинӣ, рақам ва нуқта, аз 3 аломат',myId:'ID-и ман',idLogin:'ID-и шумо логини воридшавии шумо ҳам ҳаст',passAgain:'Паролро такрор кунед',passDiff:'Паролҳо мувофиқ нестанд',curPass:'Пароли ҳозира',newPass:'Пароли нав',badCur:'Пароли ҳозира нодуруст аст',badNew:'Парол ба қоидаҳо мувофиқ нест',pr_len:'На камтар аз 6 аломат',pr_up:'Ақаллан як ҳарфи калон',pr_low:'Ақаллан як ҳарфи хурд',pr_dig:'Ақаллан як рақам',backup:'Нусхаи эҳтиётӣ',exportJ:'Боргирии нусха',importJ:'Боркунии нусха',copyJ:'Нусхабардории маълумот',resetDemo:'Баргардондани маълумоти намунавӣ',clearAll:'Тоза кардан ва оғози кор',clearHint:'Ҳамаи маълумоти намунавӣ нест мешавад. Вуруди роҳбар мемонад: rahbar / Zihn2026. Паролро фавран иваз кунед.',dataNote:'Ҳоло маълумот дар ҳамин браузер нигоҳ дошта мешавад. Барои он ки омӯзгорон, донишҷӯён ва волидон аз телефонҳои худ ворид шаванд, система ба пойгоҳи онлайн пайваст мешавад (марҳилаи навбатӣ).',
credTitle:'Дастрасӣ тайёр аст',credSub:'Логин ва паролро ба шахс фиристед. Пас аз вуруд ӯ паролро дар танзимот худаш иваз мекунад.',sendWa:'WhatsApp',sendSms:'SMS',copy:'Нусхабардории матн',copied:'Нусхабардорӣ шуд',noPhone:'Телефон нишон дода нашудааст: матнро нусха карда худатон фиристед',
hello:'Салом',myAtt:'Ҳозиршавӣ',myAbs:'Ғоибиҳо',myAvg:'Холи миёна',myPay:'Пардохт',nextLessons:'Дарсҳои наздик',recentGrades:'Баҳоҳои охирин',hwToDo:'Вазифаҳо барои супоридан',childOf:'Фарзанд',readOnly:'Танҳо барои дидан',
pay_ok:'Пардохт шуд',pay_soon:'Пардохт наздик аст',pay_over:'Мӯҳлат гузашт',pay_done:'Курс пурра пардохт шуд',pay_closed:'Баста',nextPay:'Пардохти навбатӣ',payUntil:'то',overdueSince:'мӯҳлат буд',monthsPaid:'Моҳҳои пардохтшуда',noDebt:'Қарз нест',perMonth:'моҳ',
none:'Ҳоло холӣ',login2:'Логин',pass2:'Парол',
msgHi:'Салом',msgReg:'Шумо дар системаи маркази зеҳни сунъии Zihn AI сабт шудед.',msgRole:'Нақш',msgChild:'Дар ин ҷо баҳо, ғоибиҳо, ҷадвал ва пардохти фарзандатонро мебинед',msgLink:'Вуруд',msgChange:'Пас аз вуруд паролро дар қисми «Танзимот» иваз кунед.'
}};
const t=k=>T[lang][k]??T.ru[k]??k;
/* Telegram-бот центра: «Настройки» → «Telegram» */
Object.assign(T.ru,{src_tg:'Telegram',src_app:'Приложение',tgH:'Telegram',tgSub:'Бот центра: заявки, вопросы, расписание, баллы, ДЗ и напоминания об оплате.',
tgLink:'Подключить мой Telegram',tgRelink:'Подключить другой Telegram',tgLinked:'Ваш Telegram подключён: уведомления приходят в бот.',
tgLinkHint:'Откроется Telegram. Нажмите «Старт» — и готово, номер вводить не нужно.',
tgTeam:'Заявки и вопросы клиентов',tgGroupOn:'Приходят в группу менеджеров.',tgPrivate:'Сейчас приходят вам в личку. Чтобы получала вся команда, создайте группу в Telegram и добавьте туда бота — она подключится сама.',
tgNoChat:'Нажмите «Подключить мой Telegram» выше — заявки начнут приходить вам в личку.',tgUsers:'Пользователей бота',tgChange:'Сменить бота (новый токен)',
tgSetupP:'Бот уже готов и ждёт только своего имени в Telegram. Это делается один раз, около минуты:',
tgS1:'Откройте @BotFather в Telegram и отправьте /newbot',tgS2:'Напишите название (например, Zihn AI) и логин, который заканчивается на bot (например, zihn_ai_bot)',
tgS3:'BotFather пришлёт токен. Скопируйте его, вставьте ниже и нажмите «Подключить»',
tgToken:'Токен от @BotFather',tgConnect:'Подключить',tgBad:'Это не похоже на токен. Он выглядит так: 1234567890:AAH…',
tgWait:'Подключаю бота…',tgFail:'Telegram не принял токен. Проверьте, что скопировали его целиком.',tgDone:'Бот подключён',
tgSoon:'Бот центра скоро появится. Руководитель подключает его здесь же.',tgPromo:'Получайте расписание, баллы и напоминания об оплате в Telegram',tgOpen:'Подключить'});
Object.assign(T.tj,{src_tg:'Telegram',src_app:'Барнома',tgH:'Telegram',tgSub:'Боти марказ: аризаҳо, саволҳо, ҷадвал, баҳо, вазифаи хонагӣ ва ёдраскунии пардохт.',
tgLink:'Telegram-и маро пайваст кунед',tgRelink:'Telegram-и дигарро пайваст кунед',tgLinked:'Telegram-и шумо пайваст аст: огоҳиҳо ба бот меоянд.',
tgLinkHint:'Telegram кушода мешавад. «Старт»-ро пахш кунед — тамом, рақам лозим нест.',
tgTeam:'Аризаҳо ва саволҳои мизоҷон',tgGroupOn:'Ба гурӯҳи менеҷерон меоянд.',tgPrivate:'Ҳоло ба шумо шахсан меоянд. Барои он ки тамоми даста гирад, дар Telegram гурӯҳ созед ва ботро ба он илова кунед — худаш пайваст мешавад.',
tgNoChat:'Дар боло «Telegram-и маро пайваст кунед»-ро пахш кунед — аризаҳо ба шумо шахсан меоянд.',tgUsers:'Корбарони бот',tgChange:'Иваз кардани бот (токени нав)',
tgSetupP:'Бот тайёр аст ва танҳо номи худро дар Telegram интизор аст. Ин як бор, тақрибан як дақиқа:',
tgS1:'Дар Telegram @BotFather-ро кушоед ва /newbot фиристед',tgS2:'Ном (масалан, Zihn AI) ва логинеро нависед, ки бо bot тамом мешавад (масалан, zihn_ai_bot)',
tgS3:'BotFather токен мефиристад. Онро нусха бардоред, дар поён гузоред ва «Пайваст кардан»-ро пахш кунед',
tgToken:'Токен аз @BotFather',tgConnect:'Пайваст кардан',tgBad:'Ин ба токен монанд нест. Токен чунин аст: 1234567890:AAH…',
tgWait:'Ботро пайваст мекунам…',tgFail:'Telegram токенро қабул накард. Санҷед, ки онро пурра нусха бардоштаед.',tgDone:'Бот пайваст шуд',
tgSoon:'Боти марказ ба наздикӣ пайдо мешавад. Роҳбар онро дар ҳамин ҷо пайваст мекунад.',tgPromo:'Ҷадвал, баҳо ва ёдраскунии пардохтро дар Telegram гиред',tgOpen:'Пайваст кардан'});
const STAT_CLS={active:'ok',finished:'fin',dropped:'out'};
const EXP_CATS=['rent','salary','ads','print','merch','equip','util','other'];
const WHY=['price','time','hard','far','move','other'];
const SRC=['insta','site','tg','app','wa','friend','event'];
const LSTAT=['new','contacted','trial','enrolled','lost'];
const METH=['cash','alif','eskhata'];
const COL={mint:'#5ef0b4',lime:'#c8f53b',amber:'#ffb85c',coral:'#ff7a6b',blue:'#7cc4ff'};

/* ================= ДАННЫЕ ================= */
/* Слой данных: с config.js — онлайн-база Supabase (см. раздел ОНЛАЙН-БАЗА), без него — демо в браузере. */
const KEY='zihn-sys-db-v2';
let DB=null;
const saveDB=()=>{if(TOK){try{localStorage.setItem(CKEY,JSON.stringify(DB))}catch(e){}schedulePush();return}try{localStorage.setItem(KEY,JSON.stringify(DB))}catch(e){toast('⚠ storage')}};
/* ID записей уникальны и между устройствами: время + случайное число */
const nid=()=>{const v=Math.max((DB.seq||1000)+1,Date.now()*1000+Math.floor(Math.random()*1000));DB.seq=v;return v};
const byId=(arr,id)=>DB[arr].find(x=>x.id===id);
const DEMO_PASS='Zihn2026';
/* ---------- данные по умолчанию: сайт, магазин, шаблоны ---------- */
const SITE_DEF={
 'Основы ИИ':{key:'ai',nameTj:'Асосҳои зеҳни сунъӣ',len:75,days:[1,3,5],
  desc:{ru:'Промптинг, ИИ-фото в ChatGPT и Gemini, видео в Google Flow, презентации и рекламный контент для бизнеса.',tj:'Промптинг, акс бо ChatGPT ва Gemini, видео бо Google Flow, презентатсия ва контенти рекламавӣ барои бизнес.'},
  who:{ru:'Для всех, кто хочет зарабатывать на контенте и фрилансе',tj:'Барои ҳамае, ки мехоҳанд бо контент ва фриланс даромад гиранд'},
  final:{ru:'Свой мини-фильм или мультфильм, созданный ИИ',tj:'Филми хурд ё мултфилми худ бо зеҳни сунъӣ'},
  prog:{ru:['Что такое ИИ и как он работает','Промптинг: как правильно ставить задачи','ИИ-фото в ChatGPT и Gemini','Видео в Google Flow','Презентации и рекламный контент для бизнеса','Фриланс: как найти первых клиентов','Итоговый проект: свой мини-фильм'],tj:['Зеҳни сунъӣ чист ва чӣ тавр кор мекунад','Промптинг: чӣ тавр дуруст супориш додан','Акс бо ChatGPT ва Gemini','Видео бо Google Flow','Презентатсия ва контенти рекламавӣ барои бизнес','Фриланс: чӣ тавр мизоҷони аввалро ёфтан','Лоиҳаи ниҳоӣ: филми хурди худ']}},
 'Вайб Кодинг':{key:'vibe',nameTj:'Вайб Кодинг',len:120,days:[0],
  desc:{ru:'Создание сайтов с помощью ИИ: Claude Code и Replit. Без долгого изучения кода, сразу к результату.',tj:'Сохтани сайт бо ёрии зеҳни сунъӣ: Claude Code ва Replit. Бе омӯзиши дарози код, рост ба натиҷа.'},
  who:{ru:'Для тех, кто хочет делать сайты на заказ',tj:'Барои онҳое, ки мехоҳанд барои фармоишгар сайт созанд'},
  final:{ru:'Свой готовый сайт в портфолио',tj:'Сайти тайёри худ дар портфолио'},
  prog:{ru:['Как ИИ пишет код','Первый сайт в Replit','Claude Code: проект с нуля','Дизайн, тексты и картинки сайта','Публикация сайта в интернете','Как продавать сайты на фрилансе','Итоговый проект: свой сайт'],tj:['Зеҳни сунъӣ чӣ тавр код менависад','Сайти аввал дар Replit','Claude Code: лоиҳа аз сифр','Дизайн, матн ва расмҳои сайт','Нашри сайт дар интернет','Чӣ тавр дар фриланс сайт фурӯхтан','Лоиҳаи ниҳоӣ: сайти худ']}},
 'Программирование с 0':{key:'js',nameTj:'Барномасозӣ аз 0',len:75,days:[2,4,6],
  desc:{ru:'JavaScript с нуля через практику и игры. Подходит и школьникам. Итоговый проект студент придумывает сам.',tj:'JavaScript аз сифр тавассути амалия ва бозиҳо. Барои мактаббачагон ҳам мувофиқ. Лоиҳаи ниҳоиро донишҷӯ худаш интихоб мекунад.'},
  who:{ru:'Для новичков и школьников',tj:'Барои навомӯзон ва мактаббачагон'},
  final:{ru:'Своя программа или игра',tj:'Барнома ё бозии худ'},
  prog:{ru:['Как думает программист','Переменные и типы данных','Условия и логика','Циклы','Функции','Мини-игры в браузере','Итоговый проект'],tj:['Барномасоз чӣ тавр фикр мекунад','Тағйирёбандаҳо ва навъи маълумот','Шартҳо ва мантиқ','Даврҳо','Функсияҳо','Бозиҳои хурд дар браузер','Лоиҳаи ниҳоӣ']}},
 'Front-end Level 1':{key:'fe',nameTj:'Front-end Level 1',len:75,days:[2,4,6],
  desc:{ru:'HTML, CSS и Bootstrap. Продолжение курса «Программирование с 0»: студенты сами верстают настоящие сайты.',tj:'HTML, CSS ва Bootstrap. Идомаи курси «Барномасозӣ аз 0»: донишҷӯён худашон сайтҳои воқеӣ месозанд.'},
  who:{ru:'После курса «Программирование с 0»',tj:'Баъд аз курси «Барномасозӣ аз 0»'},
  final:{ru:'Адаптивный сайт, свёрстанный своими руками',tj:'Сайти мутобиқшаванда, ки бо дасти худ сохта шудааст'},
  prog:{ru:['Структура страницы на HTML','CSS: цвета, шрифты, отступы','Flexbox и Grid','Адаптивность под телефон','Bootstrap','Сайт-визитка','Итоговый проект: свой сайт'],tj:['Сохтори саҳифа бо HTML','CSS: ранг, шрифт, фосила','Flexbox ва Grid','Мутобиқат ба телефон','Bootstrap','Сайт-визитка','Лоиҳаи ниҳоӣ: сайти худ']}}
};
const blankSite=()=>({key:'',nameTj:'',len:75,days:[1,3,5],desc:{ru:'',tj:''},who:{ru:'',tj:''},final:{ru:'',tj:''},prog:{ru:[],tj:[]},online:false,show:true,promo:true});
function defaultShop(db){
  const out=[];let i=0;const P=x=>out.push({id:db.seq+=1,...x});
  db.courses.forEach(c=>{const k=SITE_DEF[c.name]?.key;if(k)P({kind:'book',courseId:c.id,name:{ru:'Книга «'+c.name+'»',tj:'Китоби «'+(SITE_DEF[c.name].nameTj)+'»'},sub:{ru:'Китоби роҳнамо: справочник курса с QR-кодами',tj:'Китоби роҳнамо бо QR-кодҳо'},price:35,ePrice:20,status:'sale',variants:true,img:'assets/book-'+k+'.webp'})});
  P({kind:'book',name:{ru:'Новые книги',tj:'Китобҳои нав'},sub:{ru:'Готовим книги к следующим курсам',tj:'Барои курсҳои навбатӣ омода мекунем'},price:0,status:'soon',icon:'books'});
  P({kind:'merch',name:{ru:'Тетрадь Zihn',tj:'Дафтари Zihn'},sub:{ru:'На кольцах, Student Edition',tj:'Ҳалқадор, Student Edition'},price:15,status:'sale',img:'assets/notebook2.webp'});
  [['tee','Футболка Zihn','Футболкаи Zihn','Хлопок, логотип на груди','Пахта, логотип дар сина'],['hood','Худи Zihn','Худии Zihn','Тёплое, тёмно-зелёное','Гарм, сабзи торик'],['cap','Кепка Zihn','Кепкаи Zihn','Вышитый логотип','Логотипи гулдӯзӣ'],['cup','Кружка Zihn','Пиёлаи Zihn','Керамика, 350 мл','Сафолӣ, 350 мл'],['bottle','Бутылка Zihn','Шишаи Zihn','Металл, 500 мл','Металлӣ, 500 мл'],['pen','Ручка Zihn','Қалами Zihn','С логотипом','Бо логотип'],['stick','Стикеры Zihn','Стикерҳои Zihn','Для ноутбука и телефона','Барои ноутбук ва телефон']]
   .forEach(([ic,r,tj,sr,st])=>P({kind:'merch',name:{ru:r,tj},sub:{ru:sr,tj:st},price:0,status:'soon',icon:ic}));
  return out;
}
const MSG_DEF={
 pay:'Салом, {name}!\nБа шумо хотиррасон мекунем: пардохти курси «{course}» — {sum} то {date}.\nТашаккур! Zihn AI\n\nЗдравствуйте, {name}!\nНапоминаем: оплата курса «{course}» — {sum} до {date}.\nСпасибо! Zihn AI',
 absent:'Салом, {name}!\n{child} имрӯз ({date}) дар дарси «{course}» ҳозир набуд. Агар савол бошад, ба мо нависед.\nZihn AI\n\nЗдравствуйте, {name}!\n{child} сегодня ({date}) не был(а) на уроке «{course}». Если есть вопросы, напишите нам.\nZihn AI',
 lesson:'Салом, {name}!\nДарси «{course}» — {date}, соати {time}. Мо шуморо интизорем!\nZihn AI\n\nЗдравствуйте, {name}!\nУрок «{course}» — {date} в {time}. Ждём вас!\nZihn AI'
};
function defaultTpl(db){
  const id=()=>db.seq+=1;
  return {
   sched:[['Пн · Ср · Пт · 14:00',[1,3,5],'14:00'],['Пн · Ср · Пт · 16:00',[1,3,5],'16:00'],['Вт · Чт · Сб · 15:00',[2,4,6],'15:00'],['Вт · Чт · Сб · 17:00',[2,4,6],'17:00'],['Вс · 10:00',[0],'10:00']].map(([name,days,time])=>({id:id(),name,days,time})),
   hw:db.courses.flatMap(c=>(c.cat==='ai'?['Сгенерируйте 3 рекламных фото','Промпт для продающего поста','Мини-видео на 15 секунд']:['Калькулятор на JavaScript','Страница-визитка','Адаптивное меню']).map(title=>({id:id(),courseId:c.id,title,desc:'Выполните задание по материалам урока. Напишите ответ и прикрепите файл или фото результата.',days:5}))),
   msg:{...MSG_DEF},
   cert:[{id:id(),name:'Zihn AI · основной',kind:'builtin',score:true}],
   certDefault:null,minScore:50
  };
}
function migrate(db){
  if(!db.branches||!db.branches.length){db.branches=[{id:db.seq+=1,name:'Истаравшан',city:'Истаравшан',address:'',phone:'+992 90 748 76 78'}]}
  const b0=db.branches[0].id;
  db.groups.forEach(g=>{if(g.branchId==null)g.branchId=b0});
  db.students.forEach(x=>{if(x.branchId==null){const e=db.enr.find(e=>e.studentId===x.id),g=e&&db.groups.find(g=>g.id===e.groupId);x.branchId=g?g.branchId:b0}});
  db.exps.forEach(x=>{if(x.branchId==null)x.branchId=b0});
  db.leads.forEach(x=>{if(x.branchId==null)x.branchId=b0});
  db.users.forEach(u=>{if(u.branchId==null&&u.role!=='director'){const st=u.studentId&&db.students.find(x=>x.id===u.studentId);u.branchId=st?st.branchId:b0}});
  db.courses.forEach(c=>{if(!c.site)c.site={...blankSite(),...(SITE_DEF[c.name]||{}),online:false,show:true,promo:!!c.firstPrice}});
  if(!db.shop)db.shop=defaultShop(db);
  if(!db.tpl)db.tpl=defaultTpl(db);
  if(!db.tpl.cert.find(x=>x.id===db.tpl.certDefault))db.tpl.certDefault=db.tpl.cert[0].id;
  if(!db.certs)db.certs=[];
  if(!db.orders)db.orders=[];
  if(!db.incs)db.incs=[];
  db.news.forEach(n=>{n.titleTj??='';n.textTj??=''});db.jobs.forEach(n=>{n.titleTj??='';n.textTj??='';n.tags??='Оффлайн, Истаравшан'});
  db.v4=true;
}
/* демо: второй филиал, руководитель филиала и выданные сертификаты */
function demoExtras(){
  const b2={id:nid(),name:'Худжанд',city:'Худжанд',address:'',phone:''};DB.branches.push(b2);
  const g5=DB.groups.find(g=>g.name==='VB-01');if(g5){g5.branchId=b2.id;DB.enr.filter(e=>e.groupId===g5.id).forEach(e=>{const st=byId('students',e.studentId);st.branchId=b2.id;DB.users.filter(u=>u.studentId===st.id).forEach(u=>u.branchId=b2.id)})}
  DB.users.push({id:nid(),login:'shahlo.rahimova',pass:DEMO_PASS,role:'manager',name:'Шахло Рахимова',phone:'+992 92 000 00 05',branchId:b2.id});
  DB.users.push({id:nid(),login:'gulnora.saidova',pass:DEMO_PASS,role:'accountant',name:'Гулнора Саидова',phone:'+992 93 000 00 07',branchId:null});
  DB.exps.push({id:nid(),date:addD(TODAY,-6),cat:'rent',amount:1500,note:'Аренда · Худжанд',courseId:null,branchId:b2.id});
  DB.enr.filter(e=>e.status==='finished').forEach(e=>autoCert(e,true));
}


function seed(){
  let s=20261204;const r=()=>(s=s*16807%2147483647)/2147483647;const pick=a=>a[Math.floor(r()*a.length)];
  const db={seq:1000,demo:true,users:[],courses:[],groups:[],students:[],enr:[],att:{},grades:[],hw:[],subs:[],pays:[],exps:[],leads:[],news:[],jobs:[],apps:[]};
  const id=()=>++db.seq;
  const U=(first,last,role,phone,extra={},login)=>{const u={id:id(),login:login||makeLogin(first,last,db.users),pass:DEMO_PASS,role,name:first+' '+last,phone,...extra};db.users.push(u);return u};
  U('Далер','Саидов','director','+992 90 000 00 01',{},'rahbar');
  U('Нилуфар','Ахмедова','admin','+992 90 000 00 02');
  const t1=U('Фаррух','Назаров','teacher','+992 90 000 00 03');
  const t2=U('Мадина','Каримова','teacher','+992 90 000 00 04');
  const C=(name,cat,months,price,col,firstPrice)=>{const c={id:id(),name,cat,months,price,firstPrice,col};db.courses.push(c);return c};
  const cAI=C('Основы ИИ','ai',1,250,'#c8f53b',199),cVB=C('Вайб Кодинг','ai',2,250,'#5ef0b4',149),cJS=C('Программирование с 0','it',1,250,'#7cc4ff',209),cFE=C('Front-end Level 1','it',2,250,'#ffb85c',229);
  const G=(name,c,tch,days,time,startOff,room)=>{const g={id:id(),name,courseId:c.id,teacherId:tch.id,days,time,start:addD(TODAY,-startOff),room};db.groups.push(g);return g};
  const g1=G('AI-01',cAI,t1,[1,3,5],'14:00',72,'101'),g2=G('AI-02',cAI,t1,[1,3,5],'16:00',17,'101'),g3=G('JS-01',cJS,t2,[2,4,6],'15:00',24,'102'),g4=G('FE-01',cFE,t2,[2,4,6],'17:00',39,'102'),g5=G('VB-01',cVB,t1,[0],'10:00',30,'101');
  const FN=['Алишер','Фирдавс','Шахзод','Комрон','Нозим','Парвиз','Умед','Бехруз','Амир','Исмоил','Сухроб','Джамшед','Хуршед','Азиз','Рустам','Далер'];
  const FF=['Мехрона','Сабрина','Зарина','Тахмина','Дилноза','Манижа','Шабнам','Рухшона','Фарангис','Малика','Ситора','Нигина'];
  const LN=['Рахимов','Саидов','Каримов','Назаров','Юсупов','Холов','Шарипов','Мирзоев','Ахмедов','Исмоилов','Давлатов','Раджабов'];
  const PN=['Рустам','Шариф','Карим','Саид','Джамшед','Хуршед','Фарход','Икром','Бахтиёр','Зафар','Абдулло','Нурулло'];
  const plan=[[g1,[['finished'],['finished'],['finished'],['finished'],['finished'],['finished'],['dropped',5,'time'],['dropped',16,'hard']]],
    [g2,[['active'],['active'],['active'],['active'],['active'],['active'],['dropped',4,'price']]],
    [g3,[['active'],['active'],['active'],['active'],['active'],['dropped',12,'far']]],
    [g4,[['active'],['active'],['active'],['active'],['dropped',22,'price']]],
    [g5,[['active'],['active'],['active'],['active'],['dropped',9,'time']]]];
  let n=0;
  for(const [g,list] of plan){
    const c=db.courses.find(x=>x.id===g.courseId),end=addD(g.start,c.months*30);
    for(const [st,dropDay,why] of list){
      const fem=n%3===1,first=fem?FF[n%FF.length]:FN[n%FN.length],last=LN[(n*5)%LN.length]+(fem?'а':''),father=PN[(n*7)%PN.length];
      const patr=father+(/о$/.test(father)?(fem?'евна':'евич'):(fem?'овна':'ович'));
      const stu={id:id(),first,last,patr,phone:'+992 9'+(1+n%9)+' '+String(100+Math.floor(r()*899))+' '+pad(Math.floor(r()*99))+' '+pad(Math.floor(r()*99)),parentPhone:n%2?'':'+992 93 '+String(200+n)+' 11 '+pad(n),source:pick(SRC),created:addD(g.start,-Math.floor(r()*6))};
      db.students.push(stu);
      const su=U(first,last,'student',stu.phone,{studentId:stu.id});stu.userId=su.id;if(n===21)su.demo=1;
      const pu=U(father,maleLast(last),'parent',stu.parentPhone,{studentId:stu.id});stu.parentUserId=pu.id;if(n===21)pu.demo=1;
      const e={id:id(),studentId:stu.id,groupId:g.id,date:g.start,status:st,p0:c.firstPrice||c.price,p:c.price};
      if(st==='finished')e.endDate=end;
      if(st==='dropped'){e.endDate=addD(g.start,dropDay);e.reason=why}
      db.enr.push(e);n++;
    }
    const until=TODAY<end?TODAY:end;
    for(let d=g.start;d<=until;d=addD(d,1)){
      if(!g.days.includes(pd(d).getDay()))continue;
      for(const e of db.enr.filter(x=>x.groupId===g.id)){
        if(e.status==='dropped'&&d>e.endDate)continue;
        const bad=e.status==='dropped'?.25:0,x=r();
        db.att[g.id+'|'+d+'|'+e.studentId]=x<.8-bad?'p':x<.88-bad/2?'l':x<.96?'a':'e';
        const at=db.att[g.id+'|'+d+'|'+e.studentId];
        if((at==='p'||at==='l')&&d<TODAY){const hw=Math.round(Math.max(0,22+r()*28-bad*30)),act=Math.round(Math.max(0,28+r()*22-bad*20));db.grades.push({id:id(),studentId:e.studentId,groupId:g.id,date:d,hw,act,value:hw+act})}
      }
    }
    const titles=c.cat==='ai'?['Сгенерируйте 3 рекламных фото','Промпт для продающего поста','Мини-видео на 15 секунд','Презентация для кафе']:['Калькулятор на JavaScript','Страница-визитка','Игра «Угадай число»','Адаптивное меню'];
    titles.forEach((tt,i)=>{
      const created=addD(g.start,4+i*7);if(created>TODAY)return;
      const h={id:id(),groupId:g.id,title:tt,desc:'Выполните задание по материалам урока. Напишите ответ и прикрепите файл или фото результата.',created,due:addD(created,5)};db.hw.push(h);
      for(const e of db.enr.filter(x=>x.groupId===g.id)){
        if(e.status==='dropped'&&e.endDate<h.created)continue;
        if(r()<.7){const sub={id:id(),hwId:h.id,studentId:e.studentId,text:'Готово, ссылка на работу: https://drive.google.com/demo-'+e.studentId+'-'+h.id,files:[],date:addD(h.created,1+Math.floor(r()*5))};if(sub.date<=TODAY)db.subs.push(sub)}
      }
    });
    for(const e of db.enr.filter(x=>x.groupId===g.id)){
      const stop=e.endDate&&e.endDate<TODAY?e.endDate:TODAY;
      for(let m=0;m<c.months;m++){const due=addD(g.start,m*30);if(due>stop)break;
        const last=m===c.months-1||addD(due,30)>TODAY;
        if(e.status==='active'&&last&&r()<.3)continue;
        const pdate=addD(due,Math.floor(r()*4));
        db.pays.push({id:id(),studentId:e.studentId,groupId:g.id,amount:m===0?(e.p0||c.price):c.price,date:pdate>TODAY?TODAY:pdate,method:pick(METH)});
      }
    }
  }
  /* свежее задание для демо-студента, чтобы было что сдать */
  {const ds9=db.users.find(u=>u.role==='student'&&u.demo);const dg=ds9?db.enr.find(e=>e.studentId===ds9.studentId).groupId:g2.id;const h={id:id(),groupId:dg,title:'Лендинг для кофейни',desc:'Сверстайте страницу на Bootstrap: шапка, меню, контакты. Прикрепите скриншот и архив с кодом или ссылку.',created:addD(TODAY,-1),due:addD(TODAY,4)};db.hw.push(h);
   if(ds9)db.subs=db.subs.filter(x=>!(x.studentId===ds9.studentId&&x.hwId===h.id))}
  for(let m=5;m>=0;m--){
    const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-m);const k=ds(d).slice(0,8);
    const E=(day,cat,amount,note,courseId)=>{const dd=k+pad(day);if(dd<=TODAY)db.exps.push({id:id(),date:dd,cat,amount,note,courseId:courseId||null})};
    if(m<=3)E(1,'rent',2500,'Аренда помещения');
    E(5,'ads',400+Math.round(r()*8)*100,'Таргет Instagram');
    if(m<=2){E(10,'salary',2200,'Фаррух Назаров',cAI.id);E(10,'salary',1800,'Мадина Каримова',cJS.id);E(25,'salary',900,'Мадина Каримова',cFE.id)}
    E(15,'util',250+Math.round(r()*5)*20,'Свет, интернет');
    if(m%2===0)E(18,'print',300+Math.round(r()*6)*100,'Книги и карточки курсов',m===0?cFE.id:cAI.id);
    if(m===4)E(20,'equip',7500,'Ноутбуки и проектор');
    if(m===3)E(22,'merch',1600,'Футболки, блокноты, ручки');
    if(m===1)E(12,'ads',900,'Roll-up баннеры');
  }
  const LNM=[['Самир Валиев','new',0],['Гулнора Азизова','new',1],['Шерзод Тошев','contacted',2],['Мунира Расулова','contacted',4],['Икром Сафаров','trial',5],['Зебо Камолова','trial',6],['Нодир Хасанов','enrolled',9],['Лола Мавлонова','enrolled',12],['Фаридун Олимов','lost',14],['Диёра Шокирова','new',0]];
  LNM.forEach(([nm,st,ago],i)=>db.leads.push({id:id(),name:nm,phone:'+992 9'+(i%9+1)+' 5'+pad(i*7%99)+' '+pad(i*13%99)+' '+pad(i*29%99),courseId:[cAI,cVB,cJS,cFE][i%4].id,source:SRC[i%5],status:st,date:addD(TODAY,-ago),note:st==='lost'?'Не подошло время занятий':''}));
  db.news=[{id:id(),date:addD(TODAY,-3),title:'Zihn AI открывается в Истаравшане',text:'Первый в городе центр искусственного интеллекта и IT.'},{id:id(),date:addD(TODAY,-1),title:'Новый курс «Программирование с 0»',text:'JavaScript с нуля через практику и игры.'}];
  db.jobs=[{id:id(),date:addD(TODAY,-6),title:'Преподаватель программирования',text:'Python или JavaScript, умение объяснять просто.'},{id:id(),date:addD(TODAY,-6),title:'SMM-специалист',text:'Instagram, TikTok, YouTube, съёмка Reels.'}];
  db.apps=[{id:id(),jobId:db.jobs[0].id,name:'Бахтиёр Юнусов',phone:'+992 92 111 22 33',about:'3 года пишу на JavaScript, вёл кружок программирования в школе.',file:'Yunusov_CV.pdf',date:addD(TODAY,-2),status:'new'}];
  return db;
}
const OPEN_PRICES={'Основы ИИ':199,'Вайб Кодинг':149,'Программирование с 0':209,'Front-end Level 1':229};
function loadDB(){try{DB=JSON.parse(localStorage.getItem(KEY))}catch(e){DB=null}if(!DB||!DB.users||(DB.demo&&!DB.v4)){DB=seed();DB.v3=true;migrate(DB);demoExtras();assignCodes(DB);saveDB()}
  if(!DB.v4){migrate(DB);saveDB()}
  if(assignCodes(DB))saveDB();
  if(DB.demo&&!DB.users.some(u=>u.role==='partner')){DB.users.push({id:nid(),login:'partner.demo',pass:DEMO_PASS,role:'partner',name:'Партнёр (демо)',phone:'',branchId:null});
    const L=DB.users.filter(u=>u.role==='director'||u.role==='manager');DB.exps.forEach((e,i)=>{if(!e.dir)e.dir=e.cat==='merch'?'merch':e.cat==='ads'&&i%3===0?'online':i%5===0?'general':'offline';if(L[0]&&!e.spentBy){e.spentBy=L[i%L.length].id;e.paidFrom=i%4===0?L[i%L.length].id:'cash'}});
    if(!DB.contribs)DB.contribs=[];if(L[0])DB.contribs.push({id:nid(),by:L[0].id,byName:'',amount:3000,date:addDays(TODAY,-20),to:'cash',note:'Старт центра'},{id:nid(),by:L[L.length-1].id,byName:'',amount:500,date:addDays(TODAY,-3),to:L[0].id,note:'На баннер'});
    DB.partner={pct:30,base:'profit',name:'Образовательный центр (демо)'};saveDB()}
  if(DB.demo&&!DB.users.some(u=>u.role==='accountant')){DB.users.push({id:nid(),login:'gulnora.saidova',pass:DEMO_PASS,role:'accountant',name:'Гулнора Саидова',phone:'+992 93 000 00 07',branchId:null});saveDB()}
  if(!DB.v3){DB.courses.forEach(c=>{if(c.firstPrice===undefined&&OPEN_PRICES[c.name]){c.price=250;c.firstPrice=OPEN_PRICES[c.name]}});DB.v3=true;saveDB()}}

/* ================= ВЫЧИСЛЕНИЯ ================= */
const courseOf=g=>(g&&byId('courses',g.courseId))||{name:'—',months:1,price:0,col:'#93bba6',cat:'ai'};
const gEnd=g=>g.end||addD(g.start,courseOf(g).months*30); /* окончание: своё у группы или по длительности курса */
const stuName=s=>s?s.first+' '+s.last:'—';
/* личный ID студента: Z + год + номер (Z260001). Он же логин; у родителя ID + P */
const fmtCode=n=>'Z'+String(n).padStart(4,'0');
const maxCode=db=>db.students.reduce((m,x)=>{const k=/^Z(\d+)$/.exec(x.code||'');return k?Math.max(m,+k[1]):m},0);
function nextCode(db){const n=Math.max(db.codeSeq||0,maxCode(db))+1;db.codeSeq=n;return fmtCode(n)}
function assignCodes(db){let ch=false;
  /* старый формат Z260001 → Z0001 (логины студента и родителя меняются вместе с ID) */
  db.students.forEach(x=>{const m=/^Z\d{2}(\d{4})$/.exec(x.code||'');if(!m)return;const old=x.code,nw='Z'+m[1];x.code=nw;ch=true;
    db.users.forEach(u=>{if(u.login===old)u.login=nw;else if(u.login===old+'P')u.login=nw+'P'})});
  db.students.slice().sort((a,b)=>(a.created||'').localeCompare(b.created||'')||a.id-b.id).forEach(x=>{if(x.code)return;x.code=nextCode(db);ch=true;
  const su=db.users.find(u=>u.id===x.userId),pu=db.users.find(u=>u.id===x.parentUserId);if(su)su.login=x.code;if(pu)pu.login=x.code+'P'});return ch}
const idTag=s=>s?.code?`<span class="idt num">${esc(s.code)}</span>`:'';
const sessions=(g,until=TODAY)=>{const out=[],end=gEnd(g),stop=until<end?until:end;for(let d=g.start;d<=stop;d=addD(d,1))if(g.days.includes(pd(d).getDay()))out.push(d);return out};
const allSessions=g=>sessions(g,gEnd(g));
const enrOf=sid=>DB.enr.filter(e=>e.studentId===sid);
const groupEnr=gid=>DB.enr.filter(e=>e.groupId===gid);
function attStats(sid,gid){let p=0,l=0,a=0,e=0;for(const k in DB.att){const [g,,s]=k.split('|');if(+s!==sid||(gid&&+g!==gid))continue;const v=DB.att[k];v==='p'?p++:v==='l'?l++:v==='a'?a++:e++}const n=p+l+a+e;return {p,l,a,e,n,pct:n?Math.round((p+l)/n*100):null}}
function groupAtt(gid){let ok=0,n=0;for(const k in DB.att){if(+k.split('|')[0]!==gid)continue;n++;if(DB.att[k]==='p'||DB.att[k]==='l')ok++}return n?Math.round(ok/n*100):null}
const scores=(sid,gid)=>DB.grades.filter(x=>x.studentId===sid&&(!gid||x.groupId===gid)).map(x=>x.value);
const avgGrade=(sid,gid)=>{const g=scores(sid,gid);return g.length?Math.round(g.reduce((a,b)=>a+b,0)/g.length):null};
const avgTxt=v=>v==null?'—':v+'/100';
/* цена месяца: 1-й месяц может быть со скидкой; цены фиксируются при записи */
function monthPrice(e,i){const c=courseOf(byId('groups',e.groupId));return i===0?(e.p0??(c.firstPrice||c.price)):(e.p??c.price)}
function enrDue(e){const g=byId('groups',e.groupId);if(!g)return 0;const c=courseOf(g),stop=e.endDate&&e.endDate<TODAY?e.endDate:TODAY;let sum=0;for(let i=0;i<c.months;i++){if(addD(g.start,i*30)<=stop)sum+=monthPrice(e,i)}return sum}
const enrPaid=e=>DB.pays.filter(p=>p.studentId===e.studentId&&p.groupId===e.groupId).reduce((a,p)=>a+p.amount,0);
const stuBalance=sid=>enrOf(sid).reduce((a,e)=>a+enrPaid(e)-enrDue(e),0);
const stuStatus=sid=>{const es=enrOf(sid);if(es.some(e=>e.status==='active'))return 'active';if(es.some(e=>e.status==='finished'))return 'finished';return es.length?'dropped':'active'};
function dropStage(e){const g=byId('groups',e.groupId),len=courseOf(g).months*30,d=diffD(e.date,e.endDate||TODAY);return d<=7?'w1':d<=31&&len>31?'m1':d<len/2?'h1':d<=31?'m1':'h2'}
/* статус оплаты со сроком */
function payInfo(e){
  const g=byId('groups',e.groupId),c=courseOf(g),paid=enrPaid(e),due=enrDue(e);let mp=0,acc=0;while(mp<c.months&&acc+monthPrice(e,mp)<=paid){acc+=monthPrice(e,mp);mp++}
  const base={g,c,paid,mp,months:c.months};
  if(due-paid>0)return {...base,state:'over',amount:due-paid,date:addD(g.start,Math.min(mp,c.months-1)*30)};
  if(e.status!=='active')return {...base,state:'closed',amount:0};
  if(mp>=c.months)return {...base,state:'done',amount:0};
  const next=addD(g.start,mp*30),days=diffD(TODAY,next);
  return {...base,state:days<=5?'soon':'ok',amount:monthPrice(e,mp),date:next};
}
const monthKeys=n=>{const out=[];const d=new Date();d.setDate(1);for(let i=n-1;i>=0;i--){const x=new Date(d);x.setMonth(d.getMonth()-i);out.push(ds(x).slice(0,7))}return out};
const inPeriod=(date,per)=>per==='all'||(per==='d1'?date===TODAY:per==='d7'?date>=addDays(TODAY,-6)&&date<=TODAY:per==='d30'?date>=addDays(TODAY,-29)&&date<=TODAY:per[0]==='y'?String(date).slice(0,4)===per.slice(2):ym(date)===per);
/* приход = оплаты за курсы + оплаченные заказы с сайта + прочие доходы; расход = расходы */
const INC_CATS=['online','agency','smm','club','event','other'];
const paidOrders=()=>(DB.orders||[]).filter(o=>o.status==='paid'||o.status==='done');
const inList=()=>[...DB.pays.map(p=>({date:p.date,amount:+p.amount||0,src:'courses'})),...paidOrders().map(o=>({date:o.date,amount:+o.sum||0,src:'shop'})),...(DB.incs||[]).map(x=>({date:x.date,amount:+x.amount||0,src:x.cat}))];
const sumPays=per=>inList().filter(p=>inPeriod(p.date,per)).reduce((a,p)=>a+p.amount,0);
const sumExps=per=>DB.exps.filter(p=>inPeriod(p.date,per)).reduce((a,p)=>a+p.amount,0);

/* ===== направления, вклады, отчёт партнёру ===== */
const EXP_DIRS=['offline','online','merch','agency','club','general'];
const expDir=e=>EXP_DIRS.includes(e?.dir)?e.dir:'general';
const incDir=src=>src==='courses'?'offline':src==='shop'?'merch':['online','agency','club'].includes(src)?src:'general';
const leaders=()=>DB.users.filter(u=>u.role==='director'||u.role==='manager');
const spenders=()=>DB.users.filter(u=>!['student','parent','partner'].includes(u.role));
const uName=id=>byId('users',+id)?.name||'—';
const pfLabel=e=>e.paidFrom==='held'?t('pf_held'):e.paidFrom&&e.paidFrom!=='cash'?uName(e.paidFrom):t('pfCashS');
/* кто сколько вложил за период; «на руках» — за всё время */
function contribStats(per){
  const C=DB.contribs||[],X=DB.exps,m=new Map();
  const get=(id,name)=>{const k=id?'u'+id:'n'+(name||'—');if(!m.has(k))m.set(k,{name:id?uName(id):(name||'—'),gave:0,own:0,spent:0,got:0,used:0});return m.get(k)};
  for(const c of C)if(inPeriod(c.date,per))get(c.by,c.byName).gave+=+c.amount||0;
  for(const e of X)if(inPeriod(e.date,per)){if(e.paidFrom&&e.paidFrom!=='cash'&&e.paidFrom!=='held')get(e.paidFrom).own+=+e.amount||0;if(e.spentBy)get(e.spentBy).spent+=+e.amount||0}
  for(const c of C)if(c.to&&c.to!=='cash')get(c.to).got+=+c.amount||0;
  for(const e of X)if(e.paidFrom==='held'&&e.spentBy)get(e.spentBy).used+=+e.amount||0;
  return [...m.values()].map(p=>({...p,inv:p.gave+p.own,hands:p.got-p.used})).filter(p=>p.inv||p.spent||p.hands).sort((a,b)=>b.inv-a.inv||b.spent-a.spent)}
/* отчёт партнёру: оффлайн-обучение — все расходы центра, кроме онлайна, агентства и мерча */
const PT_OUT=['online','agency','merch'];
function partnerData(per){
  const pays=DB.pays.filter(p=>inPeriod(p.date,per)),xs=DB.exps.filter(e=>!PT_OUT.includes(expDir(e))&&inPeriod(e.date,per));
  const act=new Set(DB.enr.filter(e=>e.status==='active').map(e=>e.studentId)).size,nw=DB.enr.filter(e=>inPeriod(e.date,per)).length,fin=DB.enr.filter(e=>e.status==='finished'&&e.endDate&&inPeriod(e.endDate,per)).length;
  const rev=pays.reduce((a,p)=>a+(+p.amount||0),0),exp=xs.reduce((a,e)=>a+(+e.amount||0),0),net=rev-exp;
  const st=DB.partner||{},pc=Math.max(0,Math.min(100,+st.pct||0)),byRev=st.base==='revenue',share=Math.max(0,Math.round((byRev?rev:net)*pc/100));
  return {pays,xs,rev,exp,net,pc,byRev,share,ours:net-share,name:st.name||'',act,nw,fin}}
const FPERS=()=>{const y=+TODAY.slice(0,4);return [['d1',t('perD1')],['d7',t('per7')],['d30',t('per30')],...monthKeys(12).reverse().map(k=>[k,fm(k)]),['y:'+y,t('perY')+' '+y],['y:'+(y-1),t('perY')+' '+(y-1)],['all',t('allTime')]]};

/* ================= РОЛИ И ПРАВА ================= */
let ME=null,P={};
const NAV={
 director:['dash','branches','leads','orders','students','groups','msgs','courses','online','journal','homework','schedule','finance','partner','reports','certs','content','staff','activity','templates','settings'],
 manager:['dash','leads','orders','students','groups','msgs','online','journal','homework','schedule','finance','partner','reports','certs','staff','activity','templates','settings'],
 admin:['leads','orders','online','students','groups','msgs','schedule','payments','certs','settings'],
 accountant:['finance','partner','orders','online','reports','settings'],
 partner:['partner','settings'],
 teacher:['groups','msgs','journal','homework','online','schedule','settings'],
 student:['me','mygrades','myhw','schedule','settings'],
 parent:['me','mygrades','schedule','settings']};
const isOwner=()=>ME?.role==='director';
const isDir=()=>ME?.role==='director'||ME?.role==='manager';
const STAFF_ROLES=['director','manager','admin'];
const ICO={msgs:'M4 4h16v12H8l-4 4zM8 9h8M8 12h5',partner:'M3 3v18h18M7 15l4-4 3 3 5-6M17 8h2v2',online:'M2 4h20v13H2zM8 21h8M12 17v4M10 8l5 2.5-5 2.5z',activity:'M12 8v4l3 2M3 12a9 9 0 1 0 3-6.7M3 4v5h5',orders:'M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6M10 21h.01M17 21h.01',branches:'M3 21h18M5 21V8l7-5 7 5v13M9 21v-6h6v6M9 11h.01M15 11h.01',certs:'M12 15a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM8.5 14l-1.5 8 5-3 5 3-1.5-8',templates:'M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z',reports:'M6 2h9l5 5v15H6zM14 2v6h6M9 13h6M9 17h6M9 9h2',dash:'M4 13h6V4H4zM14 20h6v-9h-6zM14 4v4h6V4zM4 20h6v-3H4z',leads:'M4 4h16v12H8l-4 4zM8 9h8M8 12h5',students:'M16 20v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 20v-1a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',groups:'M3 7l9-4 9 4-9 4zM3 12l9 4 9-4M3 17l9 4 9-4',courses:'M2 8l10-5 10 5-10 5zM6 10v5c3 3 9 3 12 0v-5',journal:'M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9',homework:'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h4',schedule:'M4 6h16v15H4zM4 10h16M8 3v5M16 3v5',finance:'M12 2v20M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6',payments:'M2 6h20v12H2zM2 10h20M6 15h4',content:'M3 5h18v14H3zM3 9h18M7 13h5M7 16h8',staff:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21a8 8 0 0 1 16 0',settings:'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M4 12h2M18 12h2M12 4v2M12 18v2M6.3 6.3l1.4 1.4M16.3 16.3l1.4 1.4M6.3 17.7l1.4-1.4M16.3 7.7l1.4-1.4',me:'M4 11l8-7 8 7v9H4zM10 20v-5h4v5',mygrades:'M12 2l3 6.3 6.9.9-5 4.8 1.2 6.9L12 17.6 5.9 20.9l1.2-6.9-5-4.8 6.9-.9z',myhw:'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 15l2 2 4-4'};
const navLabel=v=>ME&&ME.role==='teacher'&&v==='groups'?t('n_mygroups'):t('n_'+v);
function login(l,p){const u=DB.users.find(x=>x.login.toLowerCase()===l.trim().toLowerCase()&&x.pass===p);if(!u)return false;ME=u;try{localStorage.setItem('zihn-sys-me',u.id)}catch(e){}return true}
function boot(){if(CLOUD){cloudBoot();return}loadDB();try{const b=localStorage.getItem('zihn-br');P.br=!b||b==='all'?'all':+b;if(P.br!=='all'&&!DB.branches.some(x=>x.id===P.br))P.br='all'}catch(e){}let mid=null;try{mid=+localStorage.getItem('zihn-sys-me')}catch(e){}ME=DB.users.find(u=>u.id===mid)||null;render();loadAvatars().then(()=>{if(ME)render()});setTimeout(()=>syncLeads(false),300)}
/* филиал: руководитель выбирает «все» или один; остальные сотрудники видят только свой */
const curBr=()=>!ME?'all':ME.role==='director'?(P.br||'all'):[...STAFF_ROLES,'accountant'].includes(ME.role)?(ME.branchId||'all'):'all';
const brName=id=>DB.branches.find(b=>b.id===id)?.name||'—';
const newBr=()=>{const b=curBr();return b==='all'?DB.branches[0]?.id:b};
function scoped(fn){
  const b=curBr();if(b==='all')return fn();
  const full=DB,gids=new Set(full.groups.filter(g=>g.branchId===b).map(g=>g.id)),sids=new Set(full.students.filter(s=>s.branchId===b).map(s=>s.id));
  full.enr.forEach(e=>{if(gids.has(e.groupId))sids.add(e.studentId)});
  const hw=full.hw.filter(h=>gids.has(h.groupId)),hwids=new Set(hw.map(h=>h.id)),att={};for(const k in full.att)if(gids.has(+k.split('|')[0]))att[k]=full.att[k];
  DB={...full,groups:full.groups.filter(g=>gids.has(g.id)),students:full.students.filter(s=>sids.has(s.id)),enr:full.enr.filter(e=>gids.has(e.groupId)),pays:full.pays.filter(p=>gids.has(p.groupId)),exps:full.exps.filter(x=>x.branchId===b),incs:(full.incs||[]).filter(x=>x.branchId===b),orders:(full.orders||[]).filter(x=>x.branchId===b),leads:full.leads.filter(l=>l.branchId===b),hw,subs:full.subs.filter(x=>hwids.has(x.hwId)),grades:full.grades.filter(g=>gids.has(g.groupId)),att,users:full.users.filter(u=>u.role==='director'||u.branchId===b||(u.studentId&&sids.has(u.studentId))),certs:full.certs.filter(c=>sids.has(c.studentId))};
  try{return fn()}finally{DB=full}
}
function render(){
  document.documentElement.lang=lang==='tj'?'tg':'ru';
  document.querySelectorAll('[data-t]').forEach(el=>el.textContent=t(el.dataset.t));
  document.querySelectorAll('.lang').forEach(el=>el.innerHTML=['tj','ru'].map(l=>`<button type="button" data-lang="${l}" class="${l===lang?'on':''}">${l.toUpperCase()}</button>`).join(''));
  if(!ME){$('#loginView').hidden=false;$('#appView').hidden=true;renderLogin();return}
  $('#loginView').hidden=true;$('#appView').hidden=false;
  const allowed=NAV[ME.role];
  let v=(location.hash||'').slice(1);if(!allowed.includes(v))v=allowed[0];
  $('#meAv').outerHTML=`<a href="#settings" id="meAv" class="melink" aria-label="${t('profile')}">${ava(ME)}</a>`;
  $('#meName').textContent=ME.name;$('#meRole').textContent=t('r_'+ME.role)+(ME.branchId&&STAFF_ROLES.includes(ME.role)?' · '+brName(ME.branchId):'');
  if(CLOUD&&$('#net').hidden)setNet(TOK?'on':'off');
  const newL=scoped(()=>DB.leads.filter(l=>l.status==='new').length),newA=DB.apps.filter(a=>a.status==='new').length,newO=(DB.orders||[]).filter(o=>o.status==='new').length;
  $('#nav').innerHTML=allowed.map(k=>`<a href="#${k}" class="${k===v?'on':''}"><svg viewBox="0 0 24 24"><path d="${ICO[k]}"/></svg>${navLabel(k)}${k==='leads'&&newL?`<span class="cnt">${newL}</span>`:''}${k==='content'&&newA?`<span class="cnt">${newA}</span>`:''}${k==='orders'&&newO?`<span class="cnt">${newO}</span>`:''}</a>`).join('');
  const bakOld=TOK&&isOwner()&&(!DB.bak||Date.now()-new Date(DB.bak)>30*864e5)&&DB.students.length>0;
  const bar=(bakOld?`<div class="demoBar"><span>🗄 ${t('archOld')}</span><button class="btn sm" data-act="archive">⬇ ${t('archBtn')}</button></div>`:'')+(DB.demo&&isDir()?`<div class="demoBar"><span>${t('demoBar')}</span><a class="btn sm" href="#settings">${t('toSettings')}</a></div>`:'');
  const brBar=STAFF_ROLES.includes(ME.role)?`<div class="gbar"><div class="gsearch"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input id="gq" placeholder="${t('gSearch')}" autocomplete="off" aria-label="${t('gSearch')}"><kbd>/</kbd><div class="gres" id="gres" hidden></div></div>${ME.role==='director'?`<select id="brSel" class="gsel" aria-label="${t('branch')}"><option value="all">${t('allBranches')}</option>${DB.branches.map(b=>`<option value="${b.id}" ${P.br===b.id?'selected':''}>${esc(b.name)}</option>`).join('')}</select>`:`<span class="brtag">${esc(brName(ME.branchId))}</span>`}</div>`:'';
  $('#main').innerHTML=brBar+bar+(v==='branches'?VIEWS[v]():scoped(()=>VIEWS[v]()));
  bindGbar();
  $('#nav a.on')?.scrollIntoView({inline:'center',block:'nearest'});
  after[v]?.();
  if(needSetup()&&!P.setupShown&&!$('#ov').classList.contains('on')){P.setupShown=1;ACT.setup()}
}
const head=(k,sub,acts='')=>`<div class="top"><div><h1>${navLabel(k)}${Array.isArray(T.ru['h_'+k])?` <button class="qbtn" data-act="help" data-id="${k}" aria-label="?">?</button>`:''}</h1>${sub?`<p>${sub}</p>`:''}</div><div class="acts">${acts}</div></div>`;
const kpi=(lbl,val,small='',color='')=>`<div class="kpi"><span>${lbl}</span><b style="${color?'color:'+color:''}">${val}</b>${small?`<small>${small}</small>`:''}</div>`;
const hbars=(rows,max)=>{max=max||Math.max(1,...rows.map(r=>r.v));return `<div class="hb">${rows.map(r=>`<span>${esc(r.l)}</span><div class="tr"><i style="width:${Math.max(r.v?2:0,r.v/max*100)}%;background:${r.c||COL.mint}"></i></div><span class="v">${r.f??r.v}</span>`).join('')}</div>`};
const tbl=(heads,rows,cls='stack')=>rows.length?`<div class="tw"><table class="${cls}"><thead><tr>${heads.map(h=>`<th class="${h.r?'r':''}">${h.l??h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`:`<div class="tw"><div class="empty">${t('none')}</div></div>`;
const td=(l,v,r)=>`<td data-l="${esc(l)}" class="${r?'r':''}">${v}</td>`;
const badge=st=>`<span class="bd ${STAT_CLS[st]||''}">${t('s_'+st)}</span>`;
const opts=(arr,cur,lab=x=>x)=>arr.map(x=>`<option value="${x}" ${String(x)===String(cur)?'selected':''}>${esc(lab(x))}</option>`).join('');
const myGroups=()=>(ME.role==='teacher'?DB.groups.filter(g=>g.teacherId===ME.id):DB.groups.slice()).sort((a,b)=>(gEnd(b)>=TODAY)-(gEnd(a)>=TODAY)||a.time.localeCompare(b.time));
const canFinDel=del=>ME?.role==='accountant'&&/data-del="(exps|incs|pays):/.test(del||'');
const editBtns=(edit,del)=>`<span class="rowacts">${edit?`<button class="btn sm ra" ${edit} title="${t('edit')}">✎<span class="ra-t">${t('edit')}</span></button>`:''}${del&&(isDir()||canFinDel(del))?`<button class="btn sm dan ra" ${del} title="${t('del')}">×<span class="ra-t">${t('del')}</span></button>`:''}</span>`;
const payBadge=pi=>`<span class="bd ${pi.state==='over'?'out':pi.state==='soon'?'warn':pi.state==='closed'?'':'ok'}">${t('pay_'+pi.state)}</span>`;
const grpSel=(id,gs,cur)=>`<select class="gsel" id="${id}" aria-label="${t('group')}">${gs.map(x=>`<option value="${x.id}" ${x.id===cur?'selected':''}>${esc(x.name)} · ${esc(courseOf(x).name)}</option>`).join('')}</select>`;

/* ================= ЭКРАНЫ ================= */
const VIEWS={},after={};

VIEWS.dash=()=>{
  const cur=ym(TODAY);
  const activeS=new Set(DB.enr.filter(e=>e.status==='active').map(e=>e.studentId)).size;
  const fin=DB.enr.filter(e=>e.status==='finished').length,drop=DB.enr.filter(e=>e.status==='dropped').length;
  const rev=sumPays(cur),exp=sumExps(cur),debt=DB.enr.reduce((a,e)=>a+Math.max(0,enrDue(e)-enrPaid(e)),0);
  const lm=DB.leads.filter(l=>ym(l.date)===cur),conv=pct(lm.filter(l=>l.status==='enrolled').length,lm.length);
  const mk=monthKeys(6),mx=Math.max(1,...mk.map(k=>Math.max(sumPays(k),sumExps(k))));
  const stages=['w1','m1','h1','h2'].map(s=>({l:t('st_'+s),v:DB.enr.filter(e=>e.status==='dropped'&&dropStage(e)===s).length,c:COL.coral}));
  const whys=WHY.map(w=>({l:t('why_'+w),v:DB.enr.filter(e=>e.status==='dropped'&&e.reason===w).length,c:COL.amber})).filter(x=>x.v);
  const crows=DB.courses.map(c=>{const gs=DB.groups.filter(g=>g.courseId===c.id).map(g=>g.id),es=DB.enr.filter(e=>gs.includes(e.groupId)),r=DB.pays.filter(p=>gs.includes(p.groupId)).reduce((a,p)=>a+p.amount,0),x=DB.exps.filter(p=>p.courseId===c.id).reduce((a,p)=>a+p.amount,0);
    return `<tr>${td(t('course'),`<b>${esc(c.name)}</b>`)}${td(t('s_active'),es.filter(e=>e.status==='active').length,1)}${td(t('s_finished'),es.filter(e=>e.status==='finished').length,1)}${td(t('s_dropped'),es.filter(e=>e.status==='dropped').length,1)}${td(t('revenue'),money(r),1)}${td(t('expenses'),money(x),1)}${td(t('profit'),`<span style="color:${r-x>=0?COL.mint:COL.coral}">${money(r-x)}</span>`,1)}</tr>`});
  return head('dash',t('dashSub'))+
  `<div class="cards">${kpi(t('active'),activeS)}${kpi(t('finished'),fin)}${kpi(t('dropped'),drop,'',COL.coral)}${kpi(t('retention'),pct(fin,fin+drop)+'%')}${kpi(t('revMonth'),money(rev),fm(cur),COL.lime)}${kpi(t('expMonth'),money(exp))}${kpi(t('profit'),money(rev-exp),'',rev-exp>=0?COL.mint:COL.coral)}${kpi(t('debts'),money(debt),'',COL.amber)}${kpi(t('newLeads'),lm.length,t('conv')+' '+conv+'%')}</div>
  <div class="g2"><div class="panel"><h2>${t('chRev')}</h2><p class="sub">${t('chRevSub')}</p><div class="leg"><span><i style="background:${COL.lime}"></i>${t('income')}</span><span><i style="background:${COL.coral}"></i>${t('expense')}</span></div>
    <div class="months">${mk.map(k=>{const a=sumPays(k),b=sumExps(k);return `<div class="mcol"><b>${a?Math.round(a/100)/10+'k':''}</b><div class="mbars"><i title="${money(a)}" style="height:${a/mx*100}%;background:${COL.lime}"></i><i title="${money(b)}" style="height:${b/mx*100}%;background:${COL.coral}"></i></div><span>${MON[lang][+k.slice(5)-1]}</span></div>`}).join('')}</div></div>
  <div class="panel"><h2>${t('chDrop')}</h2><p class="sub">${t('chDropSub')}</p>${hbars(stages)}<h3 style="margin:20px 0 10px">${t('chWhy')}</h3>${whys.length?hbars(whys):`<p class="sub">${t('none')}</p>`}</div></div>
  <div class="g2"><div><h2 style="margin-bottom:10px">${t('chCourse')}</h2>${tbl([t('course'),{l:t('s_active'),r:1},{l:t('s_finished'),r:1},{l:t('s_dropped'),r:1},{l:t('revenue'),r:1},{l:t('expenses'),r:1},{l:t('profit'),r:1}],crows)}</div>
  <div class="panel"><h2>${t('attG')}</h2><p class="sub">${t('present')} + ${t('late').toLowerCase()}</p>${hbars(DB.groups.map(g=>{const a=groupAtt(g.id);return {l:g.name+' · '+courseOf(g).name,v:a||0,f:pc(a),c:a>=85?COL.mint:a>=70?COL.amber:COL.coral}}),100)}</div></div>`;
};

const leadConn=()=>!STAFF_ROLES.includes(ME.role)?'':!ONLINE?`<div class="promo" style="margin-bottom:16px"><span>${t('leadsOff')}</span></div>`
  :!TOK&&!staffKey()?`<div class="panel lkey"><h2>🔑 ${t('leadKeyH')}</h2><p class="sub">${t('leadKeyP')}</p><form id="lkf" class="lkrow"><input id="lkey" type="password" autocomplete="off" placeholder="zihn-staff-…" aria-label="${t('staffKey')}" required><button class="btn pri">${t('leadKeyBtn')}</button></form></div>`
  :`<div class="lstat"><span class="dotg"></span>${t('leadsOn')}${lastSync?' · '+lastSync.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}):''}${syncErr?` · <b style="color:var(--coral)">⚠ ${esc(syncErr)}</b>`:''}<button class="btn sm" data-act="syncNow">↻ ${t('refresh')}</button></div>`;
VIEWS.leads=()=>head('leads',t('leadsSub'),waBtn()+`${ONLINE&&STAFF_ROLES.includes(ME.role)?`<button class="btn" data-act="opTicket">🎟 ${L2('Участник розыгрыша','Иштирокчии қуръакашӣ')}</button><a class="btn" href="../baraban/?event=opening" target="_blank" rel="noopener" style="text-decoration:none;color:inherit">🎡 ${L2('Барабан','Барабан')}</a>`:''}<button class="btn pri" data-act="newLead">+ ${t('newLead')}</button>`)+leadConn()+
  `<div class="chips" style="margin-bottom:12px">${[['',t('all')],['trial','🎓 '+L2('Пробный урок','Дарси озмоишӣ')],['opening','🎉 '+L2('День открытия','Рӯзи кушодашавӣ')],['course',L2('Заявки на курс','Аризаҳо ба курс')]].map(([k,l])=>`<button class="chip ${(P.lf||'')===k?'on':''}" data-lf="${k}">${l} · ${DB.leads.filter(x=>!k||(k==='course'?!leadEv(x):leadEv(x)===k)).length}</button>`).join('')}</div>`+
  `<div class="kan">${LSTAT.map(s=>{const ls=DB.leads.filter(l=>l.status===s&&(!P.lf||(P.lf==='course'?!leadEv(l):leadEv(l)===P.lf))).sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id);return `<div class="col"><h3><span>${t('l_'+s)}</span><span class="num">${ls.length}</span></h3>${ls.map(l=>`<div class="lc">${leadEv(l)?`<span class="bd ${leadEv(l)==='trial'?'ok':'warn'}" style="align-self:flex-start;margin-bottom:6px">${leadEv(l)==='trial'?'🎓 '+L2('Пробный урок','Дарси озмоишӣ'):'🎉 '+L2('Открытие','Кушодашавӣ')+(l.ticket?' · № '+String(l.ticket).padStart(3,'0'):'')}</span>`:''}<div style="display:flex;justify-content:space-between;gap:6px"><b>${esc(l.name)}</b>${editBtns(`data-act="newLead" data-id="${l.id}"`,`data-del="leads:${l.id}"`)}</div><span class="meta">${esc(l.phone)} · ${esc(byId('courses',l.courseId)?.name||'')} · ${t('src_'+l.source)} · ${fd(l.date)}</span>${l.note?`<span class="meta">${esc(l.note)}</span>`:''}<select data-lead="${l.id}" aria-label="${t('status')}">${opts(LSTAT,l.status,x=>t('l_'+x))}</select>${s!=='enrolled'&&s!=='lost'?`<button class="btn sm" style="margin-top:8px;width:100%" data-act="leadToStudent" data-id="${l.id}">${t('toStudent')} →</button>`:''}</div>`).join('')}</div>`}).join('')}</div>`;

/* ================= СООБЩЕНИЯ: группе, студентам, родителям, сотрудникам + шаблоны и ИИ ================= */
const MSG_F={date:['Дата','Сана','напр. 12 января'],time:['Время','Вақт','10:00'],sum:['Сумма (сомони)','Маблағ (сомонӣ)','500'],place:['Место','Ҷой','3-й этаж, ауд. 2'],note:['Подробности','Тафсилот','коротко']};
const v_=x=>x&&String(x).trim()?String(x).trim():'…';
/* шаблоны: k, иконка, [ru,tj] название, поля, текст ru, текст tj; who: 'sp' — студентам/родителям, 'staff' — сотрудникам */
const MSG_TPL=[
 ['cancel','❌',['Урок отменяется','Дарс намешавад'],'sp',['date','note'],(f,g)=>`Здравствуйте! Урок${g?' группы '+g:''} ${f.date?v_(f.date):'сегодня'} отменяется${f.note?' — '+f.note:' по уважительной причине'}. О новом времени сообщим дополнительно. Приносим извинения за неудобства.`,(f,g)=>`Салом! Дарси${g?' гурӯҳи '+g:''} ${f.date?v_(f.date):'имрӯза'} баргузор намешавад${f.note?' — '+f.note:' бо сабаби узрнок'}. Дар бораи вақти нав иловатан хабар медиҳем. Барои нороҳатӣ бубахшед.`],
 ['move','🔁',['Перенос урока','Интиқоли дарс'],'sp',['date','time','note'],(f,g)=>`Здравствуйте! Урок${g?' группы '+g:''} переносится на ${v_(f.date)} в ${v_(f.time)}.${f.note?' '+f.note+'.':''} Спасибо за понимание!`,(f,g)=>`Салом! Дарси${g?' гурӯҳи '+g:''} ба ${v_(f.date)} соати ${v_(f.time)} интиқол дода мешавад.${f.note?' '+f.note+'.':''} Ташаккур барои фаҳмиш!`],
 ['hw','📚',['Домашнее задание','Вазифаи хонагӣ'],'sp',['date','note'],(f,g)=>`Здравствуйте! Напоминаем: домашнее задание${f.note?' «'+f.note+'»':''} нужно выполнить${f.date?' до '+f.date:' к следующему уроку'}. Квесты и задания — в приложении Zihn AI.`,(f,g)=>`Салом! Хотиррасон мекунем: вазифаи хонагӣ${f.note?' «'+f.note+'»':''}-ро${f.date?' то '+f.date:' то дарси оянда'} иҷро кунед. Квестҳо ва вазифаҳо — дар барномаи Zihn AI.`],
 ['pay','💳',['Оплата за месяц','Пардохти моҳона'],'sp',['sum','date'],f=>`Здравствуйте! Напоминаем об оплате за обучение${f.sum?' — '+f.sum+' сомони':''}${f.date?' до '+f.date:''}. Оплатить можно в центре у администратора. Спасибо!`,f=>`Салом! Дар бораи пардохти таҳсил хотиррасон мекунем${f.sum?' — '+f.sum+' сомонӣ':''}${f.date?' то '+f.date:''}. Пардохтро дар марказ назди маъмур анҷом додан мумкин аст. Ташаккур!`],
 ['debt','⚠️',['Задолженность','Қарздорӣ'],'sp',['sum','date'],f=>`Здравствуйте! По обучению есть задолженность${f.sum?' '+f.sum+' сомони':''}. Просим оплатить${f.date?' до '+f.date:' в ближайшее время'}. Если есть вопросы — пожалуйста, свяжитесь с администратором.`,f=>`Салом! Аз рӯи таҳсил қарздорӣ${f.sum?' '+f.sum+' сомонӣ':''} мавҷуд аст. Хоҳиш мекунем${f.date?' то '+f.date:' дар наздиктарин вақт'} пардохт намоед. Агар савол бошад, лутфан ба маъмур муроҷиат кунед.`],
 ['exam','🧑‍💻',['Защита проекта / экзамен','Ҳимояи лоиҳа / имтиҳон'],'sp',['date','time','place'],(f,g)=>`Здравствуйте! Защита итогового проекта${g?' группы '+g:''} пройдёт ${v_(f.date)} в ${v_(f.time)}${f.place?', '+f.place:''}. Проект — 60% итоговой оценки, подготовьтесь заранее. Удачи!`,(f,g)=>`Салом! Ҳимояи лоиҳаи ниҳоии${g?' гурӯҳи '+g:''} ${v_(f.date)} соати ${v_(f.time)}${f.place?', '+f.place:''} баргузор мешавад. Лоиҳа — 60% баҳои ниҳоӣ, пешакӣ омода шавед. Барори кор!`],
 ['meeting','👨‍👩‍👧',['Родительское собрание','Маҷлиси волидайн'],'sp',['date','time','place'],f=>`Здравствуйте, уважаемые родители! Приглашаем вас на родительское собрание ${v_(f.date)} в ${v_(f.time)}${f.place?', '+f.place:' в центре Zihn AI'}. Расскажем об успехах детей и ответим на вопросы.`,f=>`Салом, волидайни мӯҳтарам! Шуморо ба маҷлиси волидайн ${v_(f.date)} соати ${v_(f.time)}${f.place?', '+f.place:' дар маркази Zihn AI'} даъват менамоем. Дар бораи муваффақиятҳои фарзандон нақл мекунем ва ба саволҳо ҷавоб медиҳем.`],
 ['grades','📊',['Итоги месяца','Натиҷаҳои моҳ'],'sp',['note'],f=>`Здравствуйте! Итоги месяца уже в приложении Zihn AI: оценки, посещаемость и домашние задания.${f.note?' '+f.note+'.':''} Спасибо за старание!`,f=>`Салом! Натиҷаҳои моҳ аллакай дар барномаи Zihn AI: баҳоҳо, иштирок ва вазифаҳои хонагӣ.${f.note?' '+f.note+'.':''} Ташаккур барои кӯшиш!`],
 ['cert','🎓',['Выдача сертификатов','Супоридани сертификатҳо'],'sp',['date','time','place'],f=>`Здравствуйте! Поздравляем с окончанием курса! Торжественная выдача сертификатов — ${v_(f.date)} в ${v_(f.time)}${f.place?', '+f.place:''}. Ждём вас и ваших родных!`,f=>`Салом! Бо хатми курс табрик мекунем! Супоридани тантанавии сертификатҳо — ${v_(f.date)} соати ${v_(f.time)}${f.place?', '+f.place:''}. Шуморо ва наздиконатонро интизорем!`],
 ['event','🎉',['Мероприятие','Чорабинӣ'],'all',['note','date','time','place'],f=>`Здравствуйте! Приглашаем вас на мероприятие${f.note?' «'+f.note+'»':''} ${v_(f.date)} в ${v_(f.time)}${f.place?', '+f.place:''}. Будем рады видеть вас!`,f=>`Салом! Шуморо ба чорабинии${f.note?' «'+f.note+'»':''} ${v_(f.date)} соати ${v_(f.time)}${f.place?', '+f.place:''} даъват менамоем. Аз дидори шумо шод мешавем!`],
 ['holiday','🗓',['Выходной / праздник','Рӯзи истироҳат / ид'],'all',['date','note'],f=>`Здравствуйте! ${v_(f.date)} — выходной день${f.note?' ('+f.note+')':''}, занятий не будет. Уроки продолжатся по обычному расписанию. Хорошего отдыха!`,f=>`Салом! ${v_(f.date)} — рӯзи истироҳат${f.note?' ('+f.note+')':''}, дарс намешавад. Дарсҳо аз рӯи ҷадвали муқаррарӣ идома меёбанд. Истироҳати хуб!`],
 ['congrats','🌟',['Поздравление','Табрик'],'all',['note'],f=>`Здравствуйте! Команда Zihn AI от всей души поздравляет вас${f.note?' '+f.note:''}! Желаем здоровья, успехов и новых достижений.`,f=>`Салом! Дастаи Zihn AI шуморо самимона${f.note?' '+f.note:''} табрик мегӯяд! Ба шумо саломатӣ, муваффақият ва дастовардҳои нав орзу дорем.`],
 ['smeet','🗣',['Собрание сотрудников','Маҷлиси кормандон'],'staff',['date','time','place','note'],f=>`Здравствуйте, коллеги! ${v_(f.date)} в ${v_(f.time)}${f.place?', '+f.place:''} состоится собрание сотрудников.${f.note?' Тема: '+f.note+'.':''} Присутствие обязательно.`,f=>`Салом, ҳамкорон! ${v_(f.date)} соати ${v_(f.time)}${f.place?', '+f.place:''} маҷлиси кормандон баргузор мешавад.${f.note?' Мавзӯъ: '+f.note+'.':''} Иштирок ҳатмист.`],
 ['ssched','📅',['Изменение расписания','Тағйири ҷадвал'],'staff',['date','note'],f=>`Здравствуйте, коллеги! С ${v_(f.date)} меняется расписание${f.note?': '+f.note:''}. Актуальное расписание — в системе Zihn AI. Пожалуйста, проверьте свои уроки.`,f=>`Салом, ҳамкорон! Аз ${v_(f.date)} ҷадвал тағйир меёбад${f.note?': '+f.note:''}. Ҷадвали нав — дар системаи Zihn AI. Лутфан дарсҳои худро санҷед.`],
 ['sreport','📝',['Журнал и отчёты','Журнал ва ҳисобот'],'staff',['date','note'],f=>`Здравствуйте, коллеги! Просим${f.date?' до '+f.date:' до конца недели'} заполнить журнал (посещаемость, оценки, домашние задания)${f.note?' и '+f.note:''}. Спасибо!`,f=>`Салом, ҳамкорон! Хоҳиш мекунем${f.date?' то '+f.date:' то охири ҳафта'} журналро (иштирок, баҳоҳо, вазифаҳо)${f.note?' ва '+f.note:''} пур кунед. Ташаккур!`],
 ['ssalary','💰',['Зарплата','Музди меҳнат'],'staff',['date'],f=>`Здравствуйте, коллеги! Зарплата за месяц будет выдана ${v_(f.date)}. Если есть вопросы — обращайтесь к руководству.`,f=>`Салом, ҳамкорон! Музди меҳнати моҳ ${v_(f.date)} дода мешавад. Агар савол бошад, ба роҳбарият муроҷиат кунед.`],
 ['sthanks','🙏',['Благодарность','Миннатдорӣ'],'staff',['note'],f=>`Здравствуйте, коллеги! Спасибо за вашу работу${f.note?' — '+f.note:''}. Вместе мы делаем Zihn AI лучше!`,f=>`Салом, ҳамкорон! Барои кори шумо ташаккур${f.note?' — '+f.note:''}. Якҷоя мо Zihn AI-ро беҳтар месозем!`],
 ['simp','📌',['Важное объявление','Эълони муҳим'],'staff',['note'],f=>`Здравствуйте, коллеги! Важное объявление: ${v_(f.note)}. Пожалуйста, примите к сведению.`,f=>`Салом, ҳамкорон! Эълони муҳим: ${v_(f.note)}. Лутфан ба инобат гиред.`]];
const AUDS=[['g_all','👥',['Группе: студенты и родители','Гурӯҳ: донишҷӯён ва волидайн']],['g_st','🎒',['Студентам группы','Донишҷӯёни гурӯҳ']],['g_par','👨‍👩‍👧',['Родителям группы','Волидайни гурӯҳ']],
 ['st_all','🎓',['Всем студентам','Ҳамаи донишҷӯён'],1],['par_all','🏠',['Всем родителям','Ҳамаи волидайн'],1],['all','📣',['Студентам и родителям','Донишҷӯён ва волидайн'],1],
 ['staff_all','🧑‍💼',['Всем сотрудникам','Ҳамаи кормандон'],1],['teachers','🧑‍🏫',['Учителям','Омӯзгорон'],1],['person','👤',['Одному человеку','Ба як нафар'],1]];
const audKind=a=>a==='staff_all'||a==='teachers'||(a==='person'&&String(P.mtp||'').startsWith('u:'))?'staff':'sp';
const audLabel=(a,lg)=>{const x=AUDS.find(z=>z[0]===a);return x?x[2][lg==='tj'?1:0]:''};
const waNum=ph=>{let d=String(ph||'').replace(/\D/g,'');if(d.length===9)d='992'+d;return d.length>=9?d:''};
const fdt=x=>{const d=new Date(x);return d.toLocaleDateString('ru-RU',{day:'2-digit',month:'2-digit'})+' '+d.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})};
const ML=()=>P.mlang||'both';
const msgCap=x=>x.replace(/([!?.]\s+)([а-яёӣӯқғҳҷa-z])/g,(m,a,b)=>a+b.toUpperCase());
const msgCompose=(ru,tj)=>{ru=msgCap(ru);tj=msgCap(tj);return ML()==='ru'?ru:ML()==='tj'?tj:tj+'\n\n'+ru};
async function msgLoad(){try{const boss=['director','manager','admin'].includes(ME?.role);const [g,l,tg,ai]=await Promise.all([rpc('msg_groups',{p_token:TOK}),rpc('msg_list',{p_token:TOK,p_limit:80}),boss?rpc('msg_targets',{p_token:TOK}):Promise.resolve({}),rpc('ai_key_status',{p_token:TOK}).catch(()=>({}))]);P.mg=g||[];P.ml=l||[];P.mtg=tg||{};P.aik=ai||{};P.merr=''}catch(e){P.mg=P.mg||[];P.ml=P.ml||[];P.merr=String(e.message||e)}if(location.hash.slice(1)==='msgs')render()}
function tplText(tp){const gname=(P.ma||'g_all').startsWith('g_')?((P.mg||[]).find(x=>x.id===($('#mgg')?.value||P.mgs))?.name||''):'';const f=P.mf||{};return msgCompose(tp[5](f,gname),tp[6](f,gname))}
VIEWS.msgs=()=>{
  const live=ONLINE&&TOK,boss=['director','manager','admin'].includes(ME?.role);
  const H=head('msgs',boss?L2('Сообщения студентам, родителям и сотрудникам: шаблоны, ИИ-помощник, приложение, Telegram, WhatsApp и SMS','Паём ба донишҷӯён, волидайн ва кормандон: қолибҳо, ёрдамчии ИИ, барнома, Telegram, WhatsApp ва SMS'):L2('Одно сообщение — всей группе: шаблоны, ИИ-помощник, приложение, Telegram, WhatsApp и SMS','Як паём — ба тамоми гурӯҳ: қолибҳо, ёрдамчии ИИ, барнома, Telegram, WhatsApp ва SMS'),waBtn());
  if(!live)return H+`<div class="panel"><p class="sub">${L2('Работает в онлайн-системе (zihnai.org/system).','Дар системаи онлайн кор мекунад (zihnai.org/system).')}</p></div>`;
  const gs=P.mg,ml=P.ml||[],gsel=P.mgs||(gs&&gs[0]?.id)||'',aud=P.ma||'g_all',kind=audKind(aud),tg=P.mtg||{},cnt=tg.counts||{};
  const auds=AUDS.filter(a=>boss||!a[3]);
  const tpls=MSG_TPL.filter(x=>x[3]==='all'||x[3]===kind);const tp=MSG_TPL.find(x=>x[0]===P.mtpl&&(x[3]==='all'||x[3]===kind));
  const needG=aud.startsWith('g_');
  const people=[...(tg.students||[]).map(x=>({...x,w:L2('студент (+ родитель)','донишҷӯ (+ волидайн)')})),...(tg.staff||[]).map(x=>({...x,w:t('r_'+x.role)||x.role}))];
  return H+`<div class="panel msgc" style="margin-bottom:16px"><h2>✉️ ${L2('Новое сообщение','Паёми нав')}</h2>
   <label>${L2('Кому','Ба кӣ')}</label><div class="chips mau">${auds.map(([k,ic,l,b])=>`<button type="button" class="chip ${aud===k?'on':''}" data-mau="${k}">${ic} ${L2(...l)}${b&&cnt[k]!=null?` · ${cnt[k]}`:''}</button>`).join('')}</div>
   ${needG?(gs===undefined?`<p class="sub">${t('netSync')}</p>`:!gs.length?`<p class="sub">${L2('Групп пока нет.','Ҳоло гурӯҳ нест.')}</p>`:`<div class="f2" style="margin-top:12px"><div><label for="mgg">${t('group')}</label><select id="mgg">${gs.map(g=>`<option value="${esc(g.id)}" ${g.id===gsel?'selected':''}>${esc(g.name)}${g.time?' · '+esc(g.time):''} · ${g.n} ${L2('уч.','нафар')}</option>`).join('')}</select></div></div>`):''}
   ${aud==='person'?`<div class="f2" style="margin-top:12px"><div><label for="mgp">${L2('Получатель','Гиранда')}</label><select id="mgp"><option value="">—</option>${people.map(p=>`<option value="${esc(p.id)}" ${p.id===P.mtp?'selected':''}>${esc(p.name||'—')} · ${esc(p.w)}</option>`).join('')}</select></div></div>`:''}
   <div class="mlang"><span>${L2('Язык','Забон')}:</span>${[['both','ТҶ + RU'],['tj','Тоҷикӣ'],['ru','Русский']].map(([k,l])=>`<button type="button" class="chip ${ML()===k?'on':''}" data-mlg="${k}">${l}</button>`).join('')}</div>
   <div class="mtabs"><button type="button" class="${P.mmode!=='ai'?'on':''}" data-mmode="tpl">🧩 ${L2('Готовые шаблоны','Қолибҳои тайёр')}</button><button type="button" class="${P.mmode==='ai'?'on':''}" data-mmode="ai">✨ ${L2('Написать с ИИ','Бо ИИ навиштан')}</button></div>
   ${P.mmode!=='ai'?`<div class="mtpl">${tpls.map(([k,ic,l])=>`<button type="button" class="mtc ${P.mtpl===k?'on':''}" data-mtpl="${k}"><i>${ic}</i><span>${L2(...l)}</span></button>`).join('')}</div>
     ${tp?`<div class="mfl">${tp[4].map(f=>`<div><label for="mf_${f}">${L2(MSG_F[f][0],MSG_F[f][1])}</label><input id="mf_${f}" data-mf="${f}" value="${esc((P.mf||{})[f]||'')}" placeholder="${esc(MSG_F[f][2])}"></div>`).join('')}</div><p class="hint">${L2('Заполните поля — текст ниже обновится сам. Потом его можно поправить.','Майдонҳоро пур кунед — матни поён худаш нав мешавад. Баъд онро ислоҳ кардан мумкин аст.')}</p>`:`<p class="hint">${L2('Выберите шаблон — текст появится сразу, останется только поправить.','Қолибро интихоб кунед — матн фавран пайдо мешавад, танҳо ислоҳ кардан мемонад.')}</p>`}`
   :`<div class="mai"><label>${L2('Тема','Мавзӯъ')}</label><div class="chips">${[...tpls.map(x=>[x[0],x[1],x[2]]),['free','💬',['Своя тема','Мавзӯи худ']]].map(([k,ic,l])=>`<button type="button" class="chip ${(P.mait||'free')===k?'on':''}" data-mait="${k}">${ic} ${L2(...l)}</button>`).join('')}</div>
     <div class="f2" style="margin-top:12px"><div style="grid-column:1/-1"><label for="maw">${L2('Коротко, о чём письмо (несколько слов)','Кӯтоҳ, паём дар бораи чӣ (якчанд калима)')}</label><input id="maw" maxlength="600" value="${esc(P.maw||'')}" placeholder="${L2('напр.: завтра урока нет, учитель болеет, перенос на субботу 15:00','масалан: пагоҳ дарс нест, омӯзгор бемор, ба шанбе 15:00')}"></div>
     <div><label for="mato">${L2('Тон','Оҳанг')}</label><select id="mato">${[['уважительный',L2('Уважительный','Эҳтиромона')],['официальный',L2('Официальный','Расмӣ')],['тёплый и дружелюбный',L2('Тёплый','Самимӣ')],['строгий, но вежливый',L2('Строгий','Ҷиддӣ')]].map(([v,l])=>`<option value="${v}" ${P.mato===v?'selected':''}>${l}</option>`).join('')}</select></div>
     <div style="display:flex;align-items:flex-end"><button type="button" class="btn pri" data-act="msgAI" style="width:100%">✨ ${L2('Подготовить текст','Матн омода кардан')}</button></div></div>
     <p class="hint">${P.aik?.set?L2('ИИ подготовит чёткий, уважительный и короткий текст. Проверьте и при необходимости поправьте.','ИИ матни равшан, эҳтиромона ва кӯтоҳ омода мекунад. Санҷед ва дар ҳолати зарурӣ ислоҳ кунед.'):L2('ИИ-ключ ещё не подключён — пока текст собирается по шаблону из ваших слов.','Калиди ИИ ҳоло пайваст нест — ҳоло матн аз рӯи қолиб аз калимаҳои шумо сохта мешавад.')+(isOwner()?' '+L2('Подключите ключ ниже ↓','Калидро дар поён пайваст кунед ↓'):'')}</p></div>`}
   <label for="mgt" style="margin-top:14px">${L2('Текст сообщения','Матни паём')}</label><textarea id="mgt" rows="8" maxlength="2000" placeholder="${L2('Выберите шаблон, попросите ИИ или напишите сами…','Қолибро интихоб кунед, аз ИИ хоҳиш кунед ё худатон нависед…')}">${esc(P.mgt||'')}</textarea>
   <p class="hint">${kind==='staff'?L2('Придёт сотрудникам в приложение и Telegram-бот. После отправки — кнопки WhatsApp и SMS для каждого.','Ба кормандон дар барнома ва Telegram меояд. Баъд — тугмаҳои WhatsApp ва SMS барои ҳар кас.'):L2('Придёт в приложение (уведомление) и Telegram-бот. После отправки — кнопки WhatsApp и SMS для каждого.','Ба барнома (огоҳӣ) ва Telegram меояд. Баъд — тугмаҳои WhatsApp ва SMS барои ҳар кас.')}</p>
   <div class="fa"><button class="btn pri" data-act="msgSend">📢 ${L2('Отправить','Фиристодан')}</button></div>
   ${P.merr?`<p class="hint" style="color:${COL.coral}">⚠ ${esc(P.merr)}</p>`:''}</div>
  ${isOwner()?`<details class="panel maik" style="margin-bottom:16px" ${P.aikOpen?'open':''}><summary>🔑 ${L2('ИИ-помощник: ключ','Ёрдамчии ИИ: калид')} — ${P.aik?.set?`<b style="color:var(--lime)">✓ ${L2('подключён','пайваст')} (${esc(P.aik.provider||'')})</b>`:L2('не подключён','пайваст нест')}</summary>
    <p class="sub">${L2('Ключ хранится только на сервере, никто не сможет его прочитать — даже в системе. Бесплатный ключ Gemini: aistudio.google.com → «Get API key».','Калид танҳо дар сервер нигоҳ дошта мешавад, ҳеҷ кас онро хонда наметавонад. Калиди ройгони Gemini: aistudio.google.com → «Get API key».')}</p>
    <div class="f2"><div><label for="aip">${L2('Сервис','Хизматрасонӣ')}</label><select id="aip">${[['gemini','Google Gemini'],['anthropic','Anthropic Claude'],['openai','OpenAI']].map(([v,l])=>`<option value="${v}" ${(P.aik?.provider||'gemini')===v?'selected':''}>${l}</option>`).join('')}</select></div><div><label for="aikey">API key</label><input id="aikey" type="password" autocomplete="off" placeholder="${P.aik?.set?'••••••••':'AIza… / sk-…'}"></div></div>
    <div class="fa"><button class="btn pri" data-act="aiKeySave">${t('save')}</button>${P.aik?.set?`<button class="btn" data-act="aiKeyDel">${L2('Отключить','Хомӯш кардан')}</button>`:''}</div></details>`:''}
  <div class="panel"><h2>🗂 ${L2('Отправленные сообщения','Паёмҳои фиристодашуда')}</h2>${ml.length?`<div class="mlist">${ml.map(m=>`<div class="mitem"><div class="mh"><span class="bd">${(AUDS.find(a=>a[0]===(m.aud||'g_all'))||AUDS[0])[1]} ${esc(audLabel(m.aud||'g_all',lang))}${m.group?' · '+esc(m.group):''}</span>${m.n?`<span class="sub" style="margin:0">${m.n} ${L2('получ.','гиранда')}</span>`:''}<b>${esc(m.author||'')}</b><span class="num" style="color:var(--mute)">${fdt(m.at)}</span>${m.mine||isDir()?`<button class="btn sm" data-msgdel="${m.id}" aria-label="${t('delete')}">🗑</button><button class="btn sm" data-msgre="${m.id}">📲 WhatsApp / SMS</button>`:''}</div><p>${esc(m.text).replace(/\n/g,'<br>')}</p></div>`).join('')}</div>`:`<p class="sub">${t('none')}</p>`}</div>`;
};
after.msgs=()=>{
  if(ONLINE&&TOK&&P.mg===undefined)msgLoad();
  const keep=()=>{P.mgt=$('#mgt')?.value??P.mgt;P.maw=$('#maw')?.value??P.maw};
  $('#mgg')?.addEventListener('change',e=>{P.mgs=e.target.value;const tp=MSG_TPL.find(x=>x[0]===P.mtpl);if(tp&&P.mmode!=='ai'){P.mgt=tplText(tp);$('#mgt').value=P.mgt}});
  $('#mgp')?.addEventListener('change',e=>{keep();P.mtp=e.target.value;render()});
  $('#mgt')?.addEventListener('input',e=>{P.mgt=e.target.value});
  $('#maw')?.addEventListener('input',e=>{P.maw=e.target.value});
  $('#mato')?.addEventListener('change',e=>{P.mato=e.target.value});
  document.querySelectorAll('[data-mau]').forEach(b=>b.addEventListener('click',()=>{keep();P.ma=b.dataset.mau;const tp=MSG_TPL.find(x=>x[0]===P.mtpl);if(tp&&tp[3]!=='all'&&tp[3]!==audKind(P.ma))P.mtpl='';render()}));
  document.querySelectorAll('[data-mlg]').forEach(b=>b.addEventListener('click',()=>{keep();P.mlang=b.dataset.mlg;const tp=MSG_TPL.find(x=>x[0]===P.mtpl);if(tp&&P.mmode!=='ai')P.mgt=tplText(tp);render()}));
  document.querySelectorAll('[data-mmode]').forEach(b=>b.addEventListener('click',()=>{keep();P.mmode=b.dataset.mmode;render()}));
  document.querySelectorAll('[data-mait]').forEach(b=>b.addEventListener('click',()=>{keep();P.mait=b.dataset.mait;render()}));
  document.querySelectorAll('[data-mtpl]').forEach(b=>b.addEventListener('click',()=>{keep();if(P.mtpl!==b.dataset.mtpl)P.mf={};P.mtpl=b.dataset.mtpl;const tp=MSG_TPL.find(x=>x[0]===P.mtpl);P.mgt=tplText(tp);render();$('#mgt')?.focus()}));
  document.querySelectorAll('[data-mf]').forEach(i=>i.addEventListener('input',()=>{P.mf={...(P.mf||{}),[i.dataset.mf]:i.value};const tp=MSG_TPL.find(x=>x[0]===P.mtpl);if(tp){P.mgt=tplText(tp);$('#mgt').value=P.mgt}}));
  $('.maik')?.addEventListener('toggle',e=>{P.aikOpen=e.target.open});
  document.querySelectorAll('[data-msgdel]').forEach(b=>b.addEventListener('click',()=>confirmDel(async()=>{try{await rpc('msg_delete',{p_token:TOK,p_id:+b.dataset.msgdel})}catch(e){toast('⚠ '+e.message)}msgLoad()})));
  document.querySelectorAll('[data-msgre]').forEach(b=>b.addEventListener('click',async()=>{const m=(P.ml||[]).find(x=>x.id===+b.dataset.msgre);if(!m)return;try{const to=await rpc('msg_to',{p_token:TOK,p_id:m.id});msgShare(m.group||audLabel(m.aud,lang),m.text,to||[],null)}catch(e){toast('⚠ '+e.message)}}));
};
/* запасной «ИИ» без ключа: собирает вежливое письмо по теме и вашим словам */
function msgLocalDraft(topic,words){
  const w=String(words||'').trim().replace(/\s+/g,' ').replace(/[.!]+$/,'');const W=w?w[0].toUpperCase()+w.slice(1):'';
  const tp=MSG_TPL.find(x=>x[0]===topic);
  if(tp){const f={};let rest=w;const take=(re,k,fn)=>{const m=rest.match(re);if(m){f[k]=fn?fn(m):m[0].trim();rest=rest.replace(m[0],' ')}};
    take(/(\d{1,2})[:.](\d{2})(?!\d)/,'time',m=>m[1].padStart(2,'0')+':'+m[2]);
    take(/(\d[\d\s]*)\s*(сомон\S*|сом\b|smn|tjs)/i,'sum',m=>m[1].trim());
    take(/(послезавтра|завтра|сегодня|имрӯз|пагоҳ|(в|во|до|с)?\s*(понедельник|вторник|сред[ауы]|четверг|пятниц[ауы]|суббот[ауы]|воскресенье|душанбе|сешанбе|чоршанбе|панҷшанбе|ҷумъа|шанбе|якшанбе)|\d{1,2}\s*(январ|феврал|март|апрел|ма[яй]|июн|июл|август|сентябр|октябр|ноябр|декабр)\S*|\d{1,2}\.\d{1,2}(\.\d{2,4})?)/i,'date',m=>m[0].trim().replace(/^(до|с)\s+/i,''));
    rest=rest.replace(/\s*,\s*(,\s*)*/g,', ').replace(/(^|\s)(в|на)\s*(,|$)/gi,'$3').replace(/^[\s,]+|[\s,]+$/g,'').replace(/\s{2,}/g,' ');
    if(rest)f.note=rest;if(tp[4].includes('place')&&!f.place&&/этаж|ауд|каб|зал|ошёна|ҳуҷра/i.test(f.note||'')){f.place=f.note;delete f.note}const g=(P.ma||'').startsWith('g_')?((P.mg||[]).find(x=>x.id===($('#mgg')?.value||P.mgs))?.name||''):'';return msgCompose(tp[5](f,g),tp[6](f,g))}
  const staff=audKind(P.ma||'g_all')==='staff';
  return msgCompose(`Здравствуйте${staff?', коллеги':''}! ${W||'…'}. Если есть вопросы — пожалуйста, свяжитесь с нами. Спасибо!\n— Zihn AI`,`Салом${staff?', ҳамкорон':''}! ${W||'…'}. Агар савол бошад, лутфан бо мо тамос гиред. Ташаккур!\n— Zihn AI`);
}
async function msgAI(){
  const words=($('#maw')?.value||'').trim(),topic=P.mait||'free';P.maw=words;
  if(!words&&topic==='free'){toast(L2('Напишите несколько слов — о чём письмо','Якчанд калима нависед — паём дар бораи чӣ'));$('#maw')?.focus();return}
  const btn=document.querySelector('[data-act=msgAI]');if(btn){btn.disabled=true;btn.textContent='✨ '+L2('Пишу…','Менависам…')}
  const tp=MSG_TPL.find(x=>x[0]===topic),g=(P.ma||'g_all').startsWith('g_')?((P.mg||[]).find(x=>x.id===($('#mgg')?.value||P.mgs))?.name||''):'';
  let text='';
  try{const r=await (await fetch(SB+'/functions/v1/tg-bot?ai=1',{method:'POST',headers:{...sbH(),'Content-Type':'application/json'},body:JSON.stringify({token:TOK,lang:ML(),tone:P.mato||'уважительный',topic:tp?tp[2][0]:'своя тема',words,audience:audLabel(P.ma||'g_all','ru')+(g?' «'+g+'»':'')})})).json();
    if(r?.ok&&r.text)text=r.text;else if(r&&!r.nokey&&r.error)toast('⚠ ИИ: '+String(r.error).slice(0,120))}catch(e){}
  if(!text)text=msgLocalDraft(topic,words);
  P.mgt=text;const ta=$('#mgt');if(ta){ta.value=text;ta.focus()}
  if(btn){btn.disabled=false;btn.textContent='✨ '+L2('Подготовить текст','Матн омода кардан')}
}
async function aiKeySave(del){
  const k=del?'':($('#aikey')?.value||'').trim();if(!del&&!k){toast(L2('Вставьте ключ','Калидро гузоред'));return}
  try{await rpc('ai_key_set',{p_token:TOK,p_provider:$('#aip')?.value||P.aik?.provider||'gemini',p_key:k});P.aik=await rpc('ai_key_status',{p_token:TOK});toast(del?L2('ИИ отключён','ИИ хомӯш шуд'):L2('Ключ сохранён ✓','Калид сабт шуд ✓'));render()}catch(e){toast('⚠ '+e.message)}
}
function msgShare(group,text,to,res){
  const row=(name,ph,who)=>{const d=waNum(ph);return `<div class="mrow"><div><b>${esc(name||'—')}</b><span class="sub" style="margin:0"> · ${who}</span><br><span class="num" style="color:var(--mute)">${esc(ph||t('noPhone'))}</span></div><div class="acts">${d?`<a class="btn sm wa" href="https://wa.me/${d}?text=${encodeURIComponent(text)}" target="_blank" rel="noopener">WhatsApp</a><a class="btn sm" href="sms:+${d}?body=${encodeURIComponent(text)}">SMS</a>`:''}</div></div>`};
  const list=to.some(x=>x.kind)?to:to.flatMap(x=>[{kind:'student',name:x.name,phone:x.phone},...(x.parentPhone||x.parent?[{kind:'parent',name:x.parent,phone:x.parentPhone,child:x.name}]:[])]);
  const who=x=>x.kind==='staff'?(t('r_'+x.role)||L2('сотрудник','корманд')):x.kind==='parent'?L2('родитель','волидайн')+(x.child?' · '+esc(x.child):''):L2('студент','донишҷӯ');
  const sms=[...new Set(list.map(x=>waNum(x.phone)).filter(Boolean))];
  modal(`<h2>📢 ${esc(group||'')}</h2>${res?`<p class="sub">✅ ${L2('Отправлено в приложение и Telegram','Ба барнома ва Telegram фиристода шуд')}${res.tg!=null?` · Telegram: ${res.tg} · ${L2('уведомления','огоҳиҳо')}: ${res.push}`:''}</p>`:''}
  <div class="promo" style="margin:10px 0"><span>${L2('Чтобы дошло всем: нажмите WhatsApp или SMS у каждого — текст уже вставлен.','Барои ҳама: дар назди ҳар кас WhatsApp ё SMS-ро пахш кунед — матн аллакай гузошта шудааст.')}</span></div>
  <div class="mrows">${list.length?list.map(x=>row(x.name||(x.kind==='parent'?L2('Родитель','Волидайн'):''),x.phone,who(x))).join(''):`<p class="sub">${L2('Получателей пока нет.','Ҳоло гиранда нест.')}</p>`}</div>
  <div class="fa">${sms.length?`<a class="btn" href="sms:${sms.map(d=>'+'+d).join(',')}?body=${encodeURIComponent(text)}">✉ ${L2('SMS всем сразу','SMS ба ҳама')}</a>`:''}<button type="button" class="btn" id="mcopy">📋 ${t('copy')}</button><button class="btn pri" data-close>${t('close')}</button></div>`);
  $('#mcopy')?.addEventListener('click',()=>{navigator.clipboard?.writeText(text).then(()=>toast(L2('Скопировано — вставьте в WhatsApp-группу','Нусха гирифта шуд — ба гурӯҳи WhatsApp гузоред')))});
}
async function msgSend(){
  const aud=P.ma||'g_all',txt=($('#mgt')?.value||'').trim();
  const target=aud.startsWith('g_')?$('#mgg')?.value:aud==='person'?$('#mgp')?.value:'';
  if((aud.startsWith('g_')||aud==='person')&&!target){toast(aud==='person'?L2('Выберите получателя','Гирандаро интихоб кунед'):L2('Выберите группу','Гурӯҳро интихоб кунед'));return}
  if(!txt){toast(L2('Напишите текст','Матн нависед'));$('#mgt')?.focus();return}
  const btn=document.querySelector('[data-act=msgSend]');if(btn)btn.disabled=true;
  try{const r=await rpc('msg_send2',{p_token:TOK,p_aud:aud,p_target:target||'',p_text:txt});if(!r?.ok)throw new Error(r?.error||'error');
    let res={tg:null,push:null};try{res=await (await fetch(SB+'/functions/v1/tg-bot?gmsg=1',{method:'POST',headers:{...sbH(),'Content-Type':'application/json'},body:JSON.stringify({id:r.id})})).json()}catch(e){}
    P.mgt='';P.mtpl='';P.mf={};msgShare(r.group||audLabel(aud,lang),txt,r.to||[],res);msgLoad()}
  catch(e){toast('⚠ '+(e.message||e))}finally{if(btn)btn.disabled=false}
}

/* ================= ВЫГРУЗКА ТАБЛИЦЫ (.xlsx — открывается в Google Таблицах и Excel) ================= */
const XCRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
const crc32=b=>{let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=XCRC[(c^b[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0};
function zipStore(files){const te=new TextEncoder(),parts=[],cd=[];let off=0;
  for(const [name,str] of files){const nm=te.encode(name),d=te.encode(str),c=crc32(d),h=new DataView(new ArrayBuffer(30));
    h.setUint32(0,0x04034b50,1);h.setUint16(4,20,1);h.setUint16(6,0x0800,1);h.setUint32(14,c,1);h.setUint32(18,d.length,1);h.setUint32(22,d.length,1);h.setUint16(26,nm.length,1);
    parts.push(new Uint8Array(h.buffer),nm,d);
    const e=new DataView(new ArrayBuffer(46));e.setUint32(0,0x02014b50,1);e.setUint16(4,20,1);e.setUint16(6,20,1);e.setUint16(8,0x0800,1);e.setUint32(16,c,1);e.setUint32(20,d.length,1);e.setUint32(24,d.length,1);e.setUint16(28,nm.length,1);e.setUint32(42,off,1);
    cd.push(new Uint8Array(e.buffer),nm);off+=30+nm.length+d.length}
  const cdl=cd.reduce((a,x)=>a+x.length,0),end=new DataView(new ArrayBuffer(22));end.setUint32(0,0x06054b50,1);end.setUint16(8,files.length,1);end.setUint16(10,files.length,1);end.setUint32(12,cdl,1);end.setUint32(16,off,1);
  return new Blob([...parts,...cd,new Uint8Array(end.buffer)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})}
const xe=v=>String(v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'');
const colN=i=>{let s='';i++;while(i){const m=(i-1)%26;s=String.fromCharCode(65+m)+s;i=(i-m-1)/26}return s};
function xlsxBlob(sheets){
  const sh=sheets.map((S,si)=>{const w=S.head.map((h,c)=>Math.min(48,Math.max(String(h).length+2,...S.rows.map(r=>String(r[c]??'').length+2))));
    const row=(r,ri,hd)=>`<row r="${ri}">${r.map((v,c)=>{const ref=colN(c)+ri;if(v===null||v===undefined||v==='')return '';if(!hd&&typeof v==='number'&&isFinite(v))return `<c r="${ref}"${S.money&&S.money.includes(c)?' s="2"':''}><v>${v}</v></c>`;return `<c r="${ref}" t="inlineStr"${hd?' s="1"':''}><is><t xml:space="preserve">${xe(v)}</t></is></c>`}).join('')}</row>`;
    const last=colN(S.head.length-1)+(S.rows.length+1);
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${w.map((x,i)=>`<col min="${i+1}" max="${i+1}" width="${x}" customWidth="1"/>`).join('')}</cols><sheetData>${row(S.head,1,1)}${S.rows.map((r,i)=>row(r,i+2)).join('')}</sheetData><autoFilter ref="A1:${last}"/></worksheet>`});
  const files=[['[Content_Types].xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((S,i)=>`<sheet name="${xe(S.name.slice(0,31))}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets>${sheets.map((S,i)=>`<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${xe(S.name.slice(0,31))}'!$A$1:$${colN(S.head.length-1)}$${S.rows.length+1}</definedName></definedNames>`).slice(0,1).join('')}</workbook>`],
    ['xl/_rels/workbook.xml.rels',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_,i)=>`<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0F3B2A"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="164" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ...sh.map((x,i)=>['xl/worksheets/sheet'+(i+1)+'.xml',x])];
  return zipStore(files)}
function sheetStudents(){
  const tj=lang==='tj',srcL=x=>x?t('src_'+x):'';
  return {name:tj?'Донишҷӯён':'Студенты',money:[12],
    head:['№','ID',t('last'),t('first'),t('patr'),t('phone'),t('parentName'),t('parentPhone'),t('group'),tj?'Курс':'Курс',t('status'),(tj?'Ҳозиршавӣ':'Посещаемость')+', %',(tj?'Тавозун':'Баланс')+', сом.',tj?'Санаи сабт':'Дата записи',t('source')],
    rows:DB.students.slice().sort((a,b)=>(a.last||'').localeCompare(b.last||'')||(a.first||'').localeCompare(b.first||'')).map((s,i)=>{const es=enrOf(s.id),gs=es.map(e=>byId('groups',e.groupId)).filter(Boolean),st=stuStatus(s.id),a=attStats(s.id).pct;
      return [i+1,s.code||'',s.last||'',s.first||'',s.patr||'',s.phone||'',byId('users',s.parentUserId)?.name||'',s.parentPhone||'',gs.map(g=>g.name).join(', '),[...new Set(gs.map(g=>byId('courses',g.courseId)?.name).filter(Boolean))].join(', '),st?t('s_'+st):'',a==null||isNaN(a)?'':Math.round(a),Math.round(stuBalance(s.id)),s.created||'',srcL(s.source)]})}}
function sheetStaff(){
  const tj=lang==='tj',us=DB.users.filter(u=>!['student','parent'].includes(u.role));
  return {name:tj?'Кормандон':'Сотрудники',head:['№',t('fullName'),t('role'),t('login'),t('phone'),tj?'Филиал':'Филиал',tj?'Гурӯҳҳо':'Группы'],
    rows:us.map((u,i)=>[i+1,u.name||'',t('r_'+u.role),u.login||'',u.phone||'',byId('branches',u.branchId)?.name||'',DB.groups.filter(g=>g.teacherId===u.id).map(g=>g.name).join(', ')])}}
function exportPeople(btn){
  const what=btn?.dataset?.what||'all',canStaff=(NAV[ME.role]||[]).includes('staff');
  const sheets=what==='staff'?[sheetStaff()]:what==='students'||!canStaff?[sheetStudents()]:[sheetStudents(),sheetStaff()];
  const nm=(what==='staff'?(lang==='tj'?'Кормандон':'Сотрудники'):what==='students'||!canStaff?(lang==='tj'?'Донишҷӯён':'Студенты'):(lang==='tj'?'Донишҷӯён ва кормандон':'Студенты и сотрудники'));
  const a=document.createElement('a');a.href=URL.createObjectURL(xlsxBlob(sheets));a.download=`Zihn AI — ${nm} ${TODAY}.xlsx`;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500);
  toast(lang==='tj'?'Файл боргирӣ шуд. Дар Google Таблицаҳо: Файл → Воридот → Боргузорӣ':'Файл скачан. В Google Таблицах: Файл → Импорт → Загрузка');
};
const expBtn=what=>`<button class="btn" data-act="exportPeople" data-what="${what}" title="${lang==='tj'?'Барои Google Таблицаҳо ва Excel':'Для Google Таблиц и Excel'}">⬇ ${lang==='tj'?'Боргирии ҷадвал':'Скачать таблицу'}</button>`;

VIEWS.students=()=>{
  const q=(P.q||'').toLowerCase(),f=P.f||'all';
  let list=DB.students.filter(s=>!q||(s.first+' '+s.last+' '+s.phone+' '+(s.code||'')).toLowerCase().includes(q));
  if(f==='debt')list=list.filter(s=>stuBalance(s.id)<0);else if(f!=='all')list=list.filter(s=>stuStatus(s.id)===f);
  const rows=list.sort((a,b)=>a.last.localeCompare(b.last)).map(s=>{const st=stuStatus(s.id),a=attStats(s.id).pct,b=stuBalance(s.id),gs=enrOf(s.id).map(e=>byId('groups',e.groupId)?.name).join(', ');
    return `<tr class="click" data-stu="${s.id}">${td(t('first'),`<span class="who">${ava(byId('users',s.userId),'sm')}<span><b>${esc(stuName(s))}</b> ${idTag(s)}</span></span>`)}${td(t('phone'),`<span class="num">${esc(s.phone)}</span>`)}${td(t('group'),esc(gs))}${td(t('status'),badge(st))}${td(t('attendance'),pc(a),1)}${td(t('balance'),`<span style="color:${b<0?COL.amber:'inherit'}">${b<0?money(b):b>0?'+'+money(b):'0'}</span>`,1)}</tr>`});
  const cnt=k=>k==='all'?DB.students.length:k==='debt'?DB.students.filter(s=>stuBalance(s.id)<0).length:DB.students.filter(s=>stuStatus(s.id)===k).length;
  return head('students','',`${expBtn('all')}<button class="btn pri" data-act="addStudent">+ ${t('addStudent')}</button>`)+
  `<div class="tools"><input id="sq" placeholder="${t('search')}" value="${esc(P.q||'')}" aria-label="${t('search')}"><div class="chips">${['all','active','finished','dropped','debt'].map(k=>`<button class="chip ${f===k?'on':''}" data-sf="${k}">${k==='all'?t('all'):k==='debt'?t('debt'):t('s_'+k)} · ${cnt(k)}</button>`).join('')}</div></div>`+
  tbl([t('fullName'),t('phone'),t('group'),t('status'),{l:t('attendance'),r:1},{l:t('balance'),r:1}],rows);
};
after.students=()=>{const q=$('#sq');if(q){q.addEventListener('input',()=>{P.q=q.value;const pos=q.selectionStart;render();const n=$('#sq');n.focus();n.setSelectionRange(pos,pos)})}};

VIEWS.groups=()=>{
  const gs=myGroups(),teach=ME.role==='teacher';
  return head('groups','',isDir()?`<button class="btn pri" data-act="newGroup">+ ${t('newGroup')}</button>`:'')+
  `<div class="gcards">${gs.map(g=>{const c=courseOf(g),es=groupEnr(g.id),act=es.filter(e=>e.status==='active').length,all=allSessions(g).length,done=sessions(g).length,a=groupAtt(g.id),tch=byId('users',g.teacherId);
    return `<button class="gc" data-grp="${g.id}"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><h2>${esc(g.name)}</h2><span class="bd" style="color:${c.col}">${esc(c.name)}</span></div>
    <div class="mt"><span>${g.days.map(d=>WD[lang][d]).join(', ')} · <span class="num">${esc(g.time)}</span></span>${teach?'':`<span>${esc(tch?.name||'')}</span>`}<span>${t('room')} ${esc(g.room||'—')}</span></div>
    <div class="mt"><span><b class="num" style="color:var(--ink)">${act}</b> ${t('s_active').toLowerCase()}</span><span><b class="num" style="color:var(--ink)">${pc(a)}</b> ${t('attendance').toLowerCase()}</span></div>
    <div><div class="prog"><i style="width:${pct(done,all)}%"></i></div><div class="mt" style="margin-top:6px"><span>${done}/${all} ${t('lessonsDone')}</span><span>${fd(g.start)} – ${fd(gEnd(g))}</span></div></div></button>`}).join('')||`<div class="empty">${t('none')}</div>`}</div>`;
};

VIEWS.courses=()=>head('courses',t('coursesSub'),`<button class="btn pri" data-act="newCourse">+ ${t('addCourse')}</button>`)+
  tbl([t('course'),t('cat'),{l:t('months'),r:1},{l:t('price'),r:1},{l:t('firstPrice'),r:1},{l:t('groups'),r:1},''],DB.courses.map(c=>`<tr>${td(t('course'),`<b style="border-left:3px solid ${esc(c.col)};padding-left:8px">${esc(c.name)}</b>`)}${td(t('cat'),esc(c.cat.toUpperCase()))}${td(t('months'),c.months,1)}${td(t('price'),money(c.price),1)}${td(t('firstPrice'),c.firstPrice&&c.firstPrice<c.price?`<b style="color:${COL.lime}">${money(c.firstPrice)}</b> <span class="bd warn">−${Math.round((1-c.firstPrice/c.price)*100)}%</span>`:'—',1)}${td(t('groups'),DB.groups.filter(g=>g.courseId===c.id).length,1)}${td('',editBtns(`data-act="newCourse" data-id="${c.id}"`,`data-del="courses:${c.id}"`),1)}</tr>`));

/* домашнее задание к уроку: срок сдачи между прошлым и этим уроком */
function hwForLesson(g,d){const ss=allSessions(g),i=ss.indexOf(d),prev=i>0?ss[i-1]:'0000';return DB.hw.filter(h=>h.groupId===g.id&&h.due>prev&&h.due<=d).sort((a,b)=>b.due.localeCompare(a.due))[0]||null}
VIEWS.journal=()=>{
  const gs=myGroups();if(!gs.length)return head('journal')+`<div class="empty">${t('none')}</div>`;
  const g=gs.find(x=>x.id===P.jg)||gs[0];P.jg=g.id;
  const all=allSessions(g),past=sessions(g);
  const d=P.jd&&all.includes(P.jd)?P.jd:(past[past.length-1]||all[0]);P.jd=d;
  const tab=P.jt||'mark',future=d>TODAY;
  const es=groupEnr(g.id).filter(e=>e.date<=d&&!(e.status==='dropped'&&e.endDate<d));
  const isMarked=x=>groupEnr(g.id).some(e=>DB.att[g.id+'|'+x+'|'+e.studentId]);
  const strip=`<div class="days" id="days">${all.map((x,i)=>`<button class="dchip ${x===d?'on':''} ${x===TODAY?'today':''} ${x>TODAY?'fut':''}" data-jday="${x}"><span>${t('lessonNo')} ${i+1}</span><b>${WD[lang][pd(x).getDay()]} ${fd(x)}</b><i class="${isMarked(x)?'ok':''}"></i></button>`).join('')}</div>`;
  const ctrl=`<div class="tools">${grpSel('jg',gs,g.id)}<div class="chips">${['mark','overview','final'].map(k=>`<button class="chip ${tab===k?'on':''}" data-jt="${k}">${k==='final'?'🎓 '+L2('Итоговая оценка','Баҳои ниҳоӣ'):t(k)}</button>`).join('')}</div></div>`;
  if(tab==='final'){
    const W=weights(),es2=groupEnr(g.id).filter(e=>e.status!=='dropped'),col=v=>v==null?'var(--mute)':gcol(v);
    const rows=es2.map(e=>{const s=byId('students',e.studentId),f=finalParts(e.studentId,g.id),cert=DB.certs.find(c=>c.enrId===e.id);
      const cell=(v,extra='')=>v==null?'<span style="color:var(--mute)">—</span>':`<b style="color:${col(v)}">${v}%</b>${extra}`;
      return `<tr>${td(t('student'),`<b>${esc(stuName(s))}</b>`)}${td(wLabel('act'),cell(f.act),1)}${td(wLabel('hw'),cell(f.hw,f.quest!=null?`<br><span style="font-size:11px;color:var(--mute)">🎮 ${f.quest}%</span>`:''),1)}${td(wLabel('att'),cell(f.att),1)}
       ${td(wLabel('proj'),`<input type="number" min="0" max="100" inputmode="numeric" class="gin" data-proj="${e.id}" value="${e.proj??''}" placeholder="0–100" style="width:84px;text-align:center" ${canGrade()?'':'disabled'}>`,1)}
       ${td(L2('Итог','Ҷамъ'),f.final==null?`<span class="bd warn">${L2('ждёт проект','интизори лоиҳа')}</span>`:`<b style="font-size:18px;color:${col(f.final)}">${f.final}</b><span style="color:var(--mute)">/100</span>`,1)}
       ${td(t('n_certs'),cert?`<span class="bd ok">${esc(cert.no)}</span>`:f.final!=null&&f.final>=minScore()?`<span class="bd ok">✓ ${L2('можно выдать','додан мумкин')}</span>`:f.final!=null?`<span class="bd out">&lt; ${minScore()}</span>`:'—')}</tr>`});
    return head('journal',L2('Итоговая оценка курса из 100 — считается сама. Учитель ставит только оценку за итоговый проект.','Баҳои ниҳоии курс аз 100 — худкор ҳисоб мешавад. Омӯзгор танҳо барои лоиҳаи ниҳоӣ баҳо мегузорад.'))+ctrl+
    `<div class="panel" style="margin-bottom:14px"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><h2 style="margin:0">⚖️ ${L2('Как считается','Чӣ тавр ҳисоб мешавад')}</h2>${isDir()?`<button class="btn sm" data-act="weightsSet">✎ ${L2('Изменить проценты','Тағйири фоизҳо')}</button>`:''}</div>
      <div class="wbar">${WK.map(k=>`<div style="flex:${W[k]||0.0001}" class="wseg w_${k}"><b>${W[k]}%</b><span>${wLabel(k)}</span></div>`).join('')}</div>
      <p class="hint">${L2('Активность и ДЗ — из баллов в журнале (0–50 → %), ДЗ также включает оценки за сданные задания и квесты (среднее по 7 урокам). Посещаемость — % посещённых уроков. Сертификат — от ','Фаъолнокӣ ва вазифа — аз холҳои журнал (0–50 → %), вазифа инчунин баҳо барои супоришҳо ва квестҳоро дар бар мегирад (миёна аз 7 дарс). Ҳозиршавӣ — % дарсҳои ҳозиршуда. Сертификат — аз ')}${minScore()}/100.</p></div>
    <div class="panel">${es2.length?tbl([t('student'),{l:`${wLabel('act')} · ${W.act}%`,r:1},{l:`${wLabel('hw')} · ${W.hw}%`,r:1},{l:`${wLabel('att')} · ${W.att}%`,r:1},{l:`${wLabel('proj')} · ${W.proj}%`,r:1},{l:L2('Итог','Ҷамъ'),r:1},t('n_certs')],rows):`<p class="sub">${t('none')}</p>`}</div>`;
  }
  if(tab==='overview'){
    const last=past.slice(-12),rows=groupEnr(g.id).map(e=>{const s=byId('students',e.studentId),av=avgGrade(e.studentId,g.id);return `<tr><td class="nm">${esc(stuName(s))}</td>${last.map(x=>{const v=DB.att[g.id+'|'+x+'|'+e.studentId],gr=DB.grades.find(q=>q.studentId===e.studentId&&q.groupId===g.id&&q.date===x),here=v==='p'||v==='l';return `<td><span class="cell ${here?'p':v?'a':''}" title="${fdy(x)}" style="${here&&gr?'background:'+gcol(gr.value)+';color:#06210f':''}">${here?(gr?gr.value:'✓'):v?'Н':''}</span></td>`}).join('')}<td class="num" style="padding-left:8px">${pc(attStats(e.studentId,g.id).pct)}</td><td class="num" style="padding-left:8px;color:${av==null?'inherit':gcol(av)}">${avgTxt(av)}</td></tr>`});
    return head('journal',t('journalSub'))+ctrl+`<div class="panel"><h2>${t('lastLessons')}</h2><p class="sub">${t('present')}: ${lang==='tj'?'хол ё':'балл или'} ✓ · Н ${t('absent')}</p><div style="overflow-x:auto"><table class="mx"><thead><tr><th></th>${last.map(x=>`<th>${pd(x).getDate()}.${pad(pd(x).getMonth()+1)}</th>`).join('')}<th>%</th><th>${t('avgGrade')}</th></tr></thead><tbody>${rows.join('')}</tbody></table></div></div>`;
  }
  const hw=hwForLesson(g,d),idx=all.indexOf(d)+1;
  const rows=es.map(e=>{const s=byId('students',e.studentId),k=g.id+'|'+d+'|'+e.studentId,v=DB.att[k],here=v==='p'||v==='l',gone=v==='a'||v==='e',gr=DB.grades.find(x=>x.studentId===e.studentId&&x.groupId===g.id&&x.date===d),sb=hw&&DB.subs.find(x=>x.hwId===hw.id&&x.studentId===e.studentId);
    const dis=future||gone?'disabled':'';
    return `<tr class="${gone?'off':''}">${td(t('student'),`<b>${esc(stuName(s))}</b>`)}
    ${td(t('mark'),`<div class="pa"><button class="p ${here?'on':''}" data-att="${k}" data-v="p" ${future?'disabled':''}>✓ ${t('present')}</button><button class="a ${gone?'on':''}" data-att="${k}" data-v="a" ${future?'disabled':''}>✕ ${t('absent')}</button></div>${gone&&ME.role!=='student'?' '+msgBtn('absent',e.studentId,{course:courseOf(g).name,date:fdy(d)},'✉ '+t('tellParent')):''}`)}
    ${td(t('hwPart')+' / 50',`<div class="sc"><input class="gin" type="number" min="0" max="50" inputmode="numeric" placeholder="—" data-gpart="${e.studentId}:hw" value="${gr?.hw??''}" ${dis} aria-label="${t('hwPart')}">${hw?(sb?`<button class="bd ok" data-hw="${hw.id}">${t('hwGot')} ✓</button>`:`<span class="bd out">${t('hwNo')}</span>`):''}</div>`)}
    ${td(t('actPart')+' / 50',`<input class="gin" type="number" min="0" max="50" inputmode="numeric" placeholder="—" data-gpart="${e.studentId}:act" value="${gr?.act??''}" ${dis} aria-label="${t('actPart')}">`)}
    ${td(t('total')+' / 100',gr&&here?`<b class="tot" style="color:${gcol(gr.value)}">${gr.value}</b>`:'<span style="color:var(--mute)">—</span>',1)}</tr>`});
  const vals=es.map(e=>DB.att[g.id+'|'+d+'|'+e.studentId]),gv=DB.grades.filter(x=>x.groupId===g.id&&x.date===d).map(x=>x.value);
  return head('journal',t('journalSub'))+ctrl+strip+
  `<div class="lesson"><div><h2>${t('lessonNo')} ${idx} · ${WDF[lang][pd(d).getDay()]}, ${fdy(d)}${d===TODAY?` <span class="bd new">${t('today')}</span>`:''}</h2>
   <p class="sub" style="margin:6px 0 0">${hw?`${t('hwForLesson')}: <a href="#" data-hw="${hw.id}" style="color:var(--lime)">${esc(hw.title)}</a> · ${t('due')} ${fd(hw.due)}`:t('noHwLesson')} · ${t('scoreRule')}</p></div>
   ${future?'':`<button class="btn" data-act="allPresent">✓ ${t('allWere')}</button>`}</div>
  ${future?`<div class="panel" style="margin-bottom:14px"><p class="sub" style="margin:0">${t('upcoming')}</p></div>`:''}
  <div class="cards">${kpi(t('present'),vals.filter(v=>v==='p'||v==='l').length+' / '+es.length,'',COL.mint)}${kpi(t('absent'),vals.filter(v=>v==='a'||v==='e').length,'',COL.coral)}${kpi(t('avgLesson'),gv.length?Math.round(gv.reduce((a,b)=>a+b,0)/gv.length)+'/100':'—','',gv.length?gcol(gv.reduce((a,b)=>a+b,0)/gv.length):'')}${kpi(hw?t('hwForLesson'):t('hwPart'),hw?DB.subs.filter(x=>x.hwId===hw.id).length+' / '+es.length:'—',hw?t('hwGot'):'')}</div>`+
  tbl([t('student'),t('mark'),t('hwPart')+' / 50',t('actPart')+' / 50',{l:t('total')+' / 100',r:1}],rows);
};
after.journal=()=>{$('#jg')?.addEventListener('change',e=>{P.jg=+e.target.value;P.jd=null;render()});if(P.jt==='final'&&ONLINE&&TOK&&P.qr===undefined)questLoad();
  document.querySelectorAll('[data-proj]').forEach(i=>i.addEventListener('change',()=>{const en=byId('enr',+i.dataset.proj);if(!en)return;const v=i.value===''?null:Math.max(0,Math.min(100,Math.round(+i.value)));if(v==null)delete en.proj;else en.proj=v;saveDB();toast(t('saved'));render()}));$('#days .dchip.on')?.scrollIntoView({inline:'center',block:'nearest'})};

VIEWS.homework=()=>{
  const gs=myGroups();if(!gs.length)return head('homework')+`<div class="empty">${t('none')}</div>`;
  const g=gs.find(x=>x.id===P.hg)||gs[0];P.hg=g.id;
  const hs=DB.hw.filter(h=>h.groupId===g.id).sort((a,b)=>b.created.localeCompare(a.created)),act=groupEnr(g.id).filter(e=>e.status!=='dropped').length;
  const rows=hs.map(h=>{const sb=DB.subs.filter(s=>s.hwId===h.id);return `<tr class="click" data-hw="${h.id}">${td(t('title'),`<b>${esc(h.title)}</b>`)}${td(t('date'),fd(h.created))}${td(t('due'),`<span style="color:${h.due<TODAY?'var(--mute)':COL.lime}">${fd(h.due)}</span>`)}${td(t('submitted'),sb.length+' / '+act,1)}</tr>`});
  return head('homework',t('hwSub'),`<button class="btn pri" data-act="newHw">+ ${t('newHw')}</button>`)+
  `<div class="tools">${grpSel('hg',gs,g.id)}</div>`+
  tbl([t('title'),t('date'),t('due'),{l:t('submitted'),r:1}],rows)+questPanel(g);
};
after.homework=()=>{$('#hg')?.addEventListener('change',e=>{P.hg=+e.target.value;render()});if(ONLINE&&TOK&&P.qr===undefined)questLoad()};
/* квесты с автопроверкой: лучший балл из 2 попыток по каждому уроку */
const QKEYS={ai:1005,vibe:1006,js:1007,fe:1008};
async function questLoad(){P.qr=null;try{if(['student','parent'].includes(ME?.role)){const h=await rpc('quest_home',{p_token:TOK});P.qr=(h?.kids||[]).flatMap(k=>Object.entries(k.stats||{}).map(([ck,v])=>{const [course,n]=ck.split(':');return {sid:k.id,course,n:+n,best:v.best,att:v.att}}))}else P.qr=await rpc('quest_results',{p_token:TOK})||[]}catch(e){P.qr=[]}if(['homework','students','journal','certs','mygrades'].includes(location.hash.slice(1)))render()}
function questPanel(g){
  const open=`<a class="btn" href="/hw/" target="_blank" rel="noopener">🎮 ${L2('Открыть квесты','Квестҳоро кушодан')}</a>`;
  if(!ONLINE||!TOK)return `<div class="panel" style="margin-top:16px"><h2>🎮 ${L2('Квесты по урокам','Квестҳои дарсӣ')}</h2><p class="sub">${L2('Интерактивные задания с автопроверкой: 2 попытки, засчитывается лучший балл.','Супоришҳои интерактивӣ бо санҷиши худкор: 2 кӯшиш, беҳтарин хол ҳисоб мешавад.')}</p>${open}</div>`;
  const c=byId('courses',g.courseId),key=Object.keys(QKEYS).find(k=>QKEYS[k]===g.courseId)||(c?.site?.key)||'';
  const st=groupEnr(g.id).filter(e=>e.status!=='dropped').map(e=>byId('students',e.studentId)).filter(Boolean);
  const R=(P.qr||[]).filter(r=>r.course===key),cell=(sid,n)=>R.find(r=>String(r.sid)===String(sid)&&r.n===n);
  const col=b=>b==null?'var(--mute)':b>=90?COL.mint:b>=75?COL.lime:b>=50?COL.amber:COL.coral;
  const rows=st.map(s=>{const rs=R.filter(r=>String(r.sid)===String(s.id)),avg=rs.length?Math.round(rs.reduce((a,r)=>a+r.best,0)/rs.length):null;
    return `<tr>${td(t('student'),`<b>${esc(stuName(s))}</b>`)}${[1,2,3,4,5,6,7].map(n=>{const x=cell(s.id,n);return td('№'+n,x?`<span title="${L2('Попыток','Кӯшиш')}: ${x.att}/2" style="font-weight:800;color:${col(x.best)}">${x.best}%</span><span style="color:var(--mute);font-size:11px"> ${x.att}/2</span>`:'<span style="color:var(--mute)">—</span>',1)}).join('')}${td(L2('Средний','Миёна'),avg==null?'—':`<b style="color:${col(avg)}">${avg}%</b>`,1)}</tr>`});
  return `<div class="panel" style="margin-top:16px"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><div><h2 style="margin:0">🎮 ${L2('Квесты по урокам — автопроверка','Квестҳои дарсӣ — санҷиши худкор')}</h2><p class="sub" style="margin:4px 0 0">${esc(c?.name||'')} · ${L2('2 попытки, засчитывается лучший балл','2 кӯшиш, беҳтарин хол ҳисоб мешавад')}</p></div>${open}</div>
   ${P.qr===null||P.qr===undefined?`<p class="sub">${t('netSync')}</p>`:!key?`<p class="sub">${L2('Для этого курса квестов пока нет.','Барои ин курс ҳоло квест нест.')}</p>`:st.length?tbl([t('student'),...[1,2,3,4,5,6,7].map(n=>({l:'№'+n,r:1})),{l:L2('Средний','Миёна'),r:1}],rows):`<p class="sub">${t('none')}</p>`}</div>`}

VIEWS.schedule=()=>{
  const off=P.wo||0,base=pd(TODAY);base.setDate(base.getDate()-((base.getDay()+6)%7)+off*7);
  let gs=DB.groups;const fam=!!ME.studentId;
  if(ME.role==='teacher')gs=myGroups();
  if(fam){const ids=enrOf(ME.studentId).filter(e=>e.status==='active').map(e=>e.groupId);gs=gs.filter(g=>ids.includes(g.id))}
  const days=[...Array(7)].map((_,i)=>{const d=new Date(base);d.setDate(base.getDate()+i);return ds(d)});
  const summary=fam?`<div class="cards">${gs.map(g=>kpi(esc(courseOf(g).name)+' · '+esc(g.name),esc(g.time),g.days.map(d=>WDF[lang][d]).join(', ')+' · '+t('room')+' '+esc(g.room||'—'),courseOf(g).col)).join('')||`<div class="empty">${t('none')}</div>`}</div>`:'';
  const now=g=>g.start>TODAY?'soon':gEnd(g)<TODAY?'done':'on';
  const terms=gs.length?`<div class="panel" style="margin-bottom:14px"><h2>📅 ${L2('Сроки обучения групп','Мӯҳлати таҳсили гурӯҳҳо')}</h2><p class="sub">${L2('Какая группа с какой даты и до какой учится. Даты меняются в карточке группы.','Кадом гурӯҳ аз кай то кай мехонад. Санаҳо дар корти гурӯҳ иваз мешаванд.')}</p><div style="margin-top:10px">${gs.slice().sort((a,b)=>a.start.localeCompare(b.start)).map(g=>{const e=gEnd(g),all=diffD(g.start,e)||1,p=Math.max(0,Math.min(100,Math.round(diffD(g.start,TODAY)/all*100))),st=now(g),c=courseOf(g);
    return `<div class="gterm"><div class="gt1"><span class="gdot" style="background:${c.col}"></span><b>${esc(g.name)}</b><span class="hint">${esc(c.name)}</span></div><div class="gt2"><span class="num">${fdy(g.start)} — ${fdy(e)}</span><span class="hint">${Math.round(all/7)} ${L2('нед.','ҳафта')} · ${allSessions(g).length} ${L2('уроков','дарс')}</span></div><div class="gt3"><div class="prog"><i style="width:${st==='soon'?0:p}%"></i></div><span class="bd ${st==='on'?'ok':''}">${st==='soon'?L2('начнётся через ','оғоз пас аз ')+diffD(TODAY,g.start)+L2(' дн.',' рӯз'):st==='done'?L2('окончена','анҷом ёфт'):L2('идёт · осталось ','меравад · боқӣ ')+diffD(TODAY,e)+L2(' дн.',' рӯз')}</span></div>${isDir()||ME.role==='manager'||ME.role==='admin'?`<button class="btn sm" data-act="newGroup" data-id="${g.id}">✎</button>`:''}</div>`}).join('')}</div></div>`:'';
  return head('schedule',t('schedSub'),`<button class="btn sm" data-wo="-1">${t('prevW')}</button><button class="btn sm" data-wo="0">${t('today')}</button><button class="btn sm" data-wo="1">${t('nextW')}</button>`)+summary+terms+
  `<div class="week">${days.map(d=>{const wd=pd(d).getDay(),ls=gs.filter(g=>g.days.includes(wd)&&d>=g.start&&d<=gEnd(g)).sort((a,b)=>a.time.localeCompare(b.time));
    return `<div class="day ${d===TODAY?'today':''}"><h3>${WDF[lang][wd]}, ${fd(d)}</h3>${ls.map(g=>`<div class="ses" style="border-left-color:${courseOf(g).col}"><b>${esc(g.time)}</b>${esc(g.name)} · ${esc(courseOf(g).name)}<br><span>${fam||ME.role==='teacher'?'':esc(byId('users',g.teacherId)?.name||'')+' · '}${t('room')} ${esc(g.room||'—')}</span></div>`).join('')}</div>`}).join('')}</div>`;
};

/* финансы: руководитель */
const payTable=per=>tbl([t('date'),t('student'),t('group'),t('method'),{l:t('sum'),r:1},''],DB.pays.filter(p=>inPeriod(p.date,per)).sort((a,b)=>b.date.localeCompare(a.date)).map(p=>`<tr>${td(t('date'),fd(p.date))}${td(t('student'),esc(stuName(byId('students',p.studentId))))}${td(t('group'),esc(byId('groups',p.groupId)?.name||'—'))}${td(t('method'),t('m_'+p.method))}${td(t('sum'),money(p.amount),1)}${td('',isDir()?editBtns(`data-act="newPay" data-pid="${p.id}"`,`data-del="pays:${p.id}"`):'',1)}</tr>`));
const debtTable=()=>tbl([t('student'),t('phone'),t('group'),t('due'),{l:t('debt'),r:1},''],DB.enr.map(e=>({e,pi:payInfo(e)})).filter(x=>x.pi.state==='over').sort((a,b)=>b.pi.amount-a.pi.amount).map(({e,pi})=>`<tr class="click" data-stu="${e.studentId}">${td(t('student'),`<b>${esc(stuName(byId('students',e.studentId)))}</b>`)}${td(t('phone'),`<span class="num">${esc(byId('students',e.studentId)?.phone||'')}</span>`)}${td(t('group'),esc(pi.g.name))}${td(t('due'),t('overdueSince')+' '+fd(pi.date))}${td(t('debt'),`<span style="color:${COL.amber}">${money(pi.amount)}</span>`,1)}${td('',msgBtn('pay',e.studentId,{course:pi.c.name,sum:money(pi.amount),date:fdy(pi.date)}),1)}</tr>`));
const srcName=k=>k==='courses'?t('s_courses2'):k==='shop'?t('s_shop2'):t('i_'+k);
/* дневной график: зелёный — приход, красный — расход */
function dayChart(days){const mx=Math.max(1,...days.map(d=>Math.max(d.i,d.x)));
  return `<div class="dch" role="img" aria-label="${t('daysH')}">${days.map(d=>`<div class="dc ${d.d===TODAY?'tdy':''}" title="${d.t||fd(d.d)} · ${t('inc')}: ${money(d.i)} · ${t('exp1')}: ${money(d.x)}"><div class="dcb"><i style="height:${d.i/mx*100}%;background:${COL.mint}"></i><i style="height:${d.x/mx*100}%;background:${COL.coral}"></i></div><span>${d.lab??+d.d.slice(8)}</span></div>`).join('')}</div><div class="dleg"><span><i style="background:${COL.mint}"></i>${t('inc')}</span><span><i style="background:${COL.coral}"></i>${t('exp1')}</span></div>`}
/* периоды финансов: месяц, последние 7/30 дней, год; диапазон дат и прошлый период для сравнения */
const perLabel=per=>per==='all'?t('allTime'):per==='d1'?t('perD1')+', '+fd(TODAY):per==='d7'?t('per7'):per==='d30'?t('per30'):per[0]==='y'?t('perY')+' '+per.slice(2):fm(per);
function perRange(per){if(per==='all')return null;if(per==='d1')return [TODAY,TODAY];if(per==='d7')return [addDays(TODAY,-6),TODAY];if(per==='d30')return [addDays(TODAY,-29),TODAY];
  if(per[0]==='y')return [per.slice(2)+'-01-01',per.slice(2)+'-12-31'];const [y,m]=per.split('-').map(Number);return [per+'-01',per+'-'+pad(new Date(y,m,0).getDate())]}
function prevRange(per){const r=perRange(per);if(!r)return null;if(per==='d1')return [addDays(TODAY,-1),addDays(TODAY,-1)];if(per==='d7')return [addDays(TODAY,-13),addDays(TODAY,-7)];if(per==='d30')return [addDays(TODAY,-59),addDays(TODAY,-30)];
  if(per[0]==='y'){const y=+per.slice(2)-1;return [y+'-01-01',y+'-12-31']}const [y,m]=per.split('-').map(Number),d=new Date(y,m-2,1),k=ds(d).slice(0,7);return perRange(k)}
const inRange=(d,r)=>r&&d>=r[0]&&d<=r[1];
function finDays(per,ins,xs){
  if(per==='all')return [];
  if(per[0]==='y'){const y=per.slice(2);return Array.from({length:12},(_,i)=>{const k=y+'-'+pad(i+1);return {d:k+'-01',lab:MON[lang][i].slice(0,3),t:fm(k),i:ins.filter(p=>ym(p.date)===k).reduce((a,p)=>a+p.amount,0),x:xs.filter(e=>ym(e.date)===k).reduce((a,e)=>a+e.amount,0)}}).filter(m=>m.d.slice(0,7)<=ym(TODAY)||m.i||m.x)}
  const r=perRange(per),out=[];for(let d=r[0];d<=r[1]&&d<=TODAY;d=addDays(d,1))out.push({d,i:ins.filter(p=>p.date===d).reduce((a,p)=>a+p.amount,0),x:xs.filter(e=>e.date===d).reduce((a,e)=>a+e.amount,0)});return out}
VIEWS.finance=()=>{
  const mk=monthKeys(12).reverse(),per=P.per||ym(TODAY);
  const rev=sumPays(per),exp=sumExps(per),ins=inList().filter(p=>inPeriod(p.date,per)),xs=DB.exps.filter(e=>inPeriod(e.date,per));
  const tIn=inList().filter(p=>p.date===TODAY).reduce((a,p)=>a+p.amount,0),tEx=DB.exps.filter(e=>e.date===TODAY).reduce((a,e)=>a+e.amount,0);
  const cats=EXP_CATS.map(c=>({l:t('c_'+c),v:xs.filter(e=>e.cat===c).reduce((a,e)=>a+e.amount,0),c:COL.coral})).filter(x=>x.v).sort((a,b)=>b.v-a.v).map(x=>({...x,f:money(x.v)+' · '+pct(x.v,exp)+'%'}));
  const srcs=['courses','shop',...INC_CATS].map(k=>({l:srcName(k),v:ins.filter(p=>p.src===k).reduce((a,p)=>a+p.amount,0),c:COL.mint})).filter(x=>x.v).sort((a,b)=>b.v-a.v).map(x=>({...x,f:money(x.v)+' · '+pct(x.v,rev)+'%'}));
  const byC=DB.courses.map(c=>{const gs=DB.groups.filter(g=>g.courseId===c.id).map(g=>g.id),r=DB.pays.filter(p=>gs.includes(p.groupId)&&inPeriod(p.date,per)).reduce((a,p)=>a+p.amount,0),x=xs.filter(p=>p.courseId===c.id).reduce((a,p)=>a+p.amount,0);return {l:c.name,r,x}});
  const days=finDays(per,ins,xs);
  /* выводы «где больше»: источник, категория расходов, курс, лучший день, сравнение с прошлым периодом */
  const pr=prevRange(per),pIn=pr?inList().filter(p=>inRange(p.date,pr)).reduce((a,p)=>a+p.amount,0):0,pEx=pr?DB.exps.filter(e=>inRange(e.date,pr)).reduce((a,e)=>a+e.amount,0):0;
  const chg=(a,b)=>b?Math.round((a-b)/b*100):null,cIn=chg(rev,pIn),cEx=chg(exp,pEx);
  const bestC=byC.filter(c=>c.r||c.x).sort((a,b)=>(b.r-b.x)-(a.r-a.x)),lossC=bestC.filter(c=>c.r-c.x<0);
  const ins1=[srcs[0]&&`💚 ${t('insInc')}: <b>${esc(srcs[0].l)}</b> — ${srcs[0].f}`,cats[0]&&`❤️ ${t('insExp')}: <b>${esc(cats[0].l)}</b> — ${cats[0].f}`,
    bestC[0]&&bestC[0].r-bestC[0].x>0&&`🏆 ${t('insCourse')}: <b>${esc(bestC[0].l)}</b> — ${money(bestC[0].r-bestC[0].x)}`,lossC[0]&&`⚠️ ${t('insLoss')}: <b>${esc(lossC[0].l)}</b> — ${money(lossC[0].r-lossC[0].x)}`,
    pr&&(cIn!=null||cEx!=null)&&`📈 ${t('insTrend')}: ${cIn!=null?`${cIn>=0?t('insUp'):t('insDown')} <b style="color:${cIn>=0?COL.mint:COL.coral}">${Math.abs(cIn)}%</b>`:''}${cIn!=null&&cEx!=null?', ':''}${cEx!=null?`${cEx>=0?t('insXUp'):t('insXDown')} <b style="color:${cEx<=0?COL.mint:COL.coral}">${Math.abs(cEx)}%</b>`:''}`].filter(Boolean);
  /* сравнение филиалов — для руководителя, когда выбраны все филиалы */
  const brs=isOwner()&&curBr()==='all'&&DB.branches.length>1?DB.branches.map(b=>{const sv=P.br;P.br=b.id;try{return scoped(()=>({l:b.name,i:sumPays(per),x:sumExps(per)}))}finally{P.br=sv}}):[];
  const act=days.filter(d=>d.i||d.x),best=act.slice().sort((a,b)=>b.i-a.i)[0],worst=act.slice().sort((a,b)=>b.x-a.x)[0];
  const tab=P.ft==='contrib'&&!isOwner()?'days':P.ft||'days';
  const dirs=EXP_DIRS.map(k=>{const i=ins.filter(p=>incDir(p.src)===k).reduce((a,p)=>a+p.amount,0),x=xs.filter(e=>expDir(e)===k).reduce((a,e)=>a+e.amount,0);return {k,i,x}}).filter(d=>d.i||d.x);
  const cs=contribStats(per),invT=cs.reduce((a,p)=>a+p.inv,0);
  const dayTable=()=>!act.length?`<div class="empty">${per==='all'?t('pickMonth'):t('noDays')}</div>`:tbl([t('date'),{l:t('inc'),r:1},{l:t('exp1'),r:1},{l:t('net'),r:1}],[...days.slice().reverse().filter(d=>d.i||d.x).map(d=>`<tr class="click ${d.d===TODAY?'trtoday':''}" data-act="dayOps" data-day="${d.d}" title="${t('dayOpsHint')}">${td(t('date'),(d.t||fd(d.d))+(d.d===TODAY?` <span class="bd ok">${t('today')}</span>`:''))}${td(t('inc'),`<span style="color:${COL.mint}">${d.i?'+'+money(d.i):'—'}</span>`,1)}${td(t('exp1'),`<span style="color:${COL.coral}">${d.x?'−'+money(d.x):'—'}</span>`,1)}${td(t('net'),`<b style="color:${d.i-d.x>=0?COL.mint:COL.coral}">${money(d.i-d.x)}</b>`,1)}</tr>`),`<tr class="trsum">${td(t('total'),`<b>${t('total')}</b>`)}${td(t('inc'),`<b style="color:${COL.mint}">+${money(rev)}</b>`,1)}${td(t('exp1'),`<b style="color:${COL.coral}">−${money(exp)}</b>`,1)}${td(t('net'),`<b style="color:${rev-exp>=0?COL.mint:COL.coral}">${money(rev-exp)}</b>`,1)}</tr>`]);
  const incTable=()=>tbl([t('date'),t('incCat'),t('note'),{l:t('sum'),r:1},''],(DB.incs||[]).filter(x=>inPeriod(x.date,per)).sort((a,b)=>b.date.localeCompare(a.date)).map(x=>`<tr>${td(t('date'),fd(x.date))}${td(t('incCat'),t('i_'+x.cat))}${td(t('note'),esc(x.note||''))}${td(t('sum'),money(x.amount),1)}${td('',editBtns(`data-act="newInc" data-id="${x.id}"`,`data-del="incs:${x.id}"`),1)}</tr>`));
  return head('finance',t('finSub'),`<button class="btn pri" data-act="newPay">+ ${t('addPay')}</button><button class="btn" data-act="newInc">+ ${t('addInc')}</button><button class="btn" data-act="newExp">+ ${t('addExp')}</button>${isOwner()?`<button class="btn" data-act="newContrib">+ ${t('addContrib')}</button>`:''}`)+
  `<div class="tools"><select class="gsel" id="per" aria-label="${t('period')}">${FPERS().map(([k,l])=>`<option value="${k}" ${k===per?'selected':''}>${l}</option>`).join('')}</select></div>
  <div class="cards">${kpi(t('today'),`<span style="color:${COL.mint}">+${money(tIn)}</span>`,`${t('exp1')}: −${money(tEx)}`)}${kpi(t('revenue'),money(rev),'',COL.lime)}${kpi(t('expenses'),money(exp),'',COL.coral)}${kpi(t('profit'),money(rev-exp),rev?t('margin')+' '+pct(rev-exp,rev)+'%':'',rev-exp>=0?COL.mint:COL.coral)}${kpi(t('debts'),money(DB.enr.reduce((a,e)=>a+Math.max(0,enrDue(e)-enrPaid(e)),0)),'',COL.amber)}${isOwner()?kpi(t('investedTotal'),money(invT),perLabel(per),COL.lime):''}</div>
  ${per!=='all'?`<div class="panel" style="margin-bottom:16px"><h2>${t('daysH')}</h2><p class="sub">${perLabel(per)} · ${t('daysSub')}</p>${dayChart(days)}${act.length?`<p class="hint" style="margin-top:10px">${best&&best.i?`${t('bestDay')}: <b>${best.t||fd(best.d)}</b> (+${money(best.i)})`:''}${worst&&worst.x?` · ${t('worstDay')}: <b>${worst.t||fd(worst.d)}</b> (−${money(worst.x)})`:''}</p>`:''}</div>`:''}
  ${ins1.length?`<div class="panel ins" style="margin-bottom:16px"><h2>${t('insH')}</h2><ul class="insl">${ins1.map(x=>`<li>${x}</li>`).join('')}</ul></div>`:''}
  ${brs.length?`<div class="panel" style="margin-bottom:16px"><h2>${t('brCmp')}</h2><p class="sub">${perLabel(per)}</p>${tbl([t('branch'),{l:t('inc'),r:1},{l:t('exp1'),r:1},{l:t('net'),r:1}],brs.sort((a,b)=>(b.i-b.x)-(a.i-a.x)).map((b,ix)=>`<tr>${td(t('branch'),`<b>${esc(b.l)}</b>${ix===0&&b.i-b.x>0?` <span class="bd ok">🏆</span>`:''}`)}${td(t('inc'),`<span style="color:${COL.mint}">+${money(b.i)}</span>`,1)}${td(t('exp1'),`<span style="color:${COL.coral}">−${money(b.x)}</span>`,1)}${td(t('net'),`<b style="color:${b.i-b.x>=0?COL.mint:COL.coral}">${money(b.i-b.x)}</b>`,1)}</tr>`))}</div>`:''}
  ${dirs.length?`<div class="panel" style="margin-bottom:16px"><h2>${t('byDir')}</h2><p class="sub">${perLabel(per)} · ${t('byDirSub')}</p>${tbl([t('dir'),{l:t('inc'),r:1},{l:t('exp1'),r:1},{l:t('net'),r:1}],dirs.map(d=>`<tr>${td(t('dir'),`<b>${t('d_'+d.k)}</b>`)}${td(t('inc'),`<span style="color:${COL.mint}">${d.i?'+'+money(d.i):'—'}</span>`,1)}${td(t('exp1'),`<span style="color:${COL.coral}">${d.x?'−'+money(d.x):'—'}</span>`,1)}${td(t('net'),`<b style="color:${d.i-d.x>=0?COL.mint:COL.coral}">${money(d.i-d.x)}</b>`,1)}</tr>`))}</div>`:''}
  ${isOwner()?`<div class="panel" style="margin-bottom:16px"><h2>${t('contribH')}</h2><p class="sub">${perLabel(per)} · ${t('contribSub')}</p>${cs.length?tbl([t('person'),{l:t('gave'),r:1},{l:t('spentOwn'),r:1},{l:t('invested'),r:1},{l:t('spent2'),r:1},{l:t('onHands'),r:1}],[...cs.map(p=>`<tr>${td(t('person'),`<b>${esc(p.name)}</b>`)}${td(t('gave'),p.gave?money(p.gave):'—',1)}${td(t('spentOwn'),p.own?money(p.own):'—',1)}${td(t('invested'),`<b style="color:${COL.lime}">${money(p.inv)}</b>`,1)}${td(t('spent2'),p.spent?money(p.spent):'—',1)}${td(t('onHands'),p.hands?`<b style="color:${p.hands>0?COL.amber:COL.coral}">${money(p.hands)}</b>`:'—',1)}</tr>`),`<tr class="trsum">${td(t('person'),`<b>${t('total')}</b>`)}${td(t('gave'),money(cs.reduce((a,p)=>a+p.gave,0)),1)}${td(t('spentOwn'),money(cs.reduce((a,p)=>a+p.own,0)),1)}${td(t('invested'),`<b style="color:${COL.lime}">${money(invT)}</b>`,1)}${td(t('spent2'),money(cs.reduce((a,p)=>a+p.spent,0)),1)}${td(t('onHands'),'',1)}</tr>`]):`<p class="sub">${t('noContrib')}</p>`}</div>`:''}
  <div class="g2"><div class="panel"><h2>${t('bySrc')}</h2><p class="sub">${perLabel(per)}</p>${srcs.length?hbars(srcs):`<p class="sub">${t('none')}</p>`}</div>
  <div class="panel"><h2>${t('topExpH')}</h2><p class="sub">${t('byCat')}</p>${cats.length?hbars(cats):`<p class="sub">${t('none')}</p>`}</div></div>
  <div class="panel" style="margin-bottom:16px"><h2>${t('byCourse')}</h2><p class="sub">${t('revenue')} − ${t('expenses').toLowerCase()}</p>${hbars(byC.map(c=>({l:c.l,v:Math.max(0,c.r-c.x),f:money(c.r-c.x),c:c.r-c.x>=0?COL.mint:COL.coral})))}</div>
  <div class="chips" style="margin-bottom:12px">${['days','pay','inc','exp',...(isOwner()?['contrib']:[]),'debt'].map(k=>`<button class="chip ${tab===k?'on':''}" data-ft="${k}">${({days:t('dayList'),pay:t('payList'),inc:t('incList'),exp:t('expList'),contrib:t('contribList'),debt:t('debtList')})[k]}</button>`).join('')}</div><p class="hint" style="margin:-4px 0 12px">✎ ${t('editHint')}</p><div hidden></div>`+
  (tab==='days'?dayTable():tab==='pay'?payTable(per):tab==='inc'?incTable():tab==='exp'?tbl([t('date'),t('whatFor'),t('category'),t('spentBy'),{l:t('sum'),r:1},''],xs.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(p=>`<tr>${td(t('date'),fd(p.date))}${td(t('whatFor'),`<span><b>${esc(p.note||t('c_'+p.cat))}</b>`+(p.courseId?` <span class="meta" style="display:inline">· ${esc(byId('courses',p.courseId)?.name||'')}</span>`:'')+'</span>')}${td(t('category'),`<span><span class="bd">${t('d_'+expDir(p))}</span><br><small class="meta" style="display:inline">${t('c_'+p.cat)}</small></span>`)}${td(t('spentBy'),'<span>'+(p.spentBy?esc(uName(p.spentBy)):'—')+`${isOwner()?`<br><small class="meta" style="display:inline">${t('paidFrom')}: ${esc(pfLabel(p))}</small>`:''}</span>`)}${td(t('sum'),money(p.amount),1)}${td('',editBtns(`data-act="newExp" data-id="${p.id}"`,`data-del="exps:${p.id}"`),1)}</tr>`)):tab==='contrib'?tbl([t('date'),t('cBy'),t('cTo'),t('note'),{l:t('sum'),r:1},''],(DB.contribs||[]).filter(c=>inPeriod(c.date,per)).sort((a,b)=>b.date.localeCompare(a.date)).map(c=>`<tr>${td(t('date'),fd(c.date))}${td(t('cBy'),`<b>${esc(c.by?uName(c.by):c.byName)}</b>`)}${td(t('cTo'),c.to==='cash'?t('cTo_cash'):t('cTo_user')+esc(uName(c.to)))}${td(t('note'),esc(c.note||''))}${td(t('sum'),money(c.amount),1)}${td('',editBtns(`data-act="newContrib" data-id="${c.id}"`,`data-del="contribs:${c.id}"`),1)}</tr>`)):debtTable());
};
after.finance=()=>{$('#per')?.addEventListener('change',e=>{P.per=e.target.value;render()})};


/* документы договора с партнёром: хранятся закрыто (sys_docs), не попадают в общий кэш */
const fsz=n=>n>1048576?(n/1048576).toFixed(1)+' МБ':Math.max(1,Math.round(n/1024))+' КБ';
async function docsLoad(force){
  if(!TOK){P.docs=P.demoDocs||(P.demoDocs=[]);return}
  if(P.docs&&!force)return;
  try{P.docs=await rpc('sys_doc_list',{p_token:TOK})||[]}catch(e){P.docs=[]}
  if(location.hash.slice(1)==='partner'||(ME&&ME.role==='partner'))render()}
const b64=buf=>{let s='';const a=new Uint8Array(buf);for(let i=0;i<a.length;i+=0x8000)s+=String.fromCharCode.apply(null,a.subarray(i,i+0x8000));return btoa(s)};
async function shrinkImg(file){const img=await createImageBitmap(file),k=Math.min(1,2200/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);return await new Promise(r=>c.toBlob(r,'image/jpeg',.85))}
async function docUpload(file){
  if(!file)return;const pdf=file.type==='application/pdf'||/\.pdf$/i.test(file.name);if(!pdf&&!/^image\//.test(file.type)){toast(t('docType'));return}
  toast(t('docUping'));let blob=file,mime='application/pdf';
  if(!pdf){try{blob=await shrinkImg(file);mime='image/jpeg'}catch(e){toast(t('docType'));return}}
  if(blob.size>10*1048576){toast(t('docBig'));return}
  const data=b64(await blob.arrayBuffer()),name=pdf?file.name:file.name.replace(/\.\w+$/,'')+'.jpg';
  try{if(TOK)await rpc('sys_doc_put',{p_token:TOK,p_name:name,p_mime:mime,p_data:data});else P.demoDocs.unshift({id:String(nid()),name,mime,size:blob.size,at:new Date().toISOString(),data});
    toast(t('docDone'));await docsLoad(true);render()}catch(e){toast('⚠ '+e.message)}}
async function docOpen(id){
  const w=window.open('','_blank');
  try{const d=TOK?await rpc('sys_doc_get',{p_token:TOK,p_id:id}):P.demoDocs.find(x=>x.id===id);if(!d){w&&w.close();return}
    const bin=atob(d.data),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
    const url=URL.createObjectURL(new Blob([u],{type:d.mime}));
    if(w)w.location.href=url;else{const a=document.createElement('a');a.href=url;a.download=d.name;document.body.appendChild(a);a.click();a.remove();toast(t('docPopup'))}
  }catch(e){w&&w.close();toast('⚠ '+e.message)}}
const docsPanel=()=>{const ds=P.docs,up=isDir();
  return `<div class="panel" style="margin-top:16px"><h2>📄 ${t('docH')}</h2><p class="sub">${t('docSub')}</p>
  ${ds===undefined?`<p class="sub">${t('docLoad')}</p>`:ds.length?`<div class="docl">${ds.map(d=>`<div class="doc"><span class="dic">${d.mime==='application/pdf'?'PDF':'IMG'}</span><span class="dn"><b>${esc(d.name)}</b><small>${fd(String(d.at).slice(0,10))} · ${fsz(d.size)}</small></span><span class="rowacts"><button type="button" class="btn sm pri" data-docopen="${esc(d.id)}">${t('docOpen')}</button>${up?`<button type="button" class="btn sm" data-docdel="${esc(d.id)}" aria-label="${t('del')}">×</button>`:''}</span></div>`).join('')}</div>`:`<p class="sub">${t('docNone')}</p>`}
  ${up?`<label class="btn pri" style="margin-top:12px;display:inline-flex">+ ${t('docAdd')}<input type="file" id="docUp" accept="application/pdf,image/*" hidden></label>`:''}</div>`};

/* отчёт партнёру: руководитель центра-партнёра видит только оффлайн-обучение, без права менять */
VIEWS.partner=()=>{
  const per=P.pper||ym(TODAY),d=partnerData(per),ro=ME.role==='partner';
  const days=finDays(per,d.pays.map(p=>({date:p.date,amount:+p.amount||0})),d.xs),act=days.filter(x=>x.i||x.x);
  const byC=DB.courses.map(c=>{const gs=new Set(DB.groups.filter(g=>g.courseId===c.id).map(g=>g.id));return {l:c.name,v:d.pays.filter(p=>gs.has(p.groupId)).reduce((a,p)=>a+(+p.amount||0),0),c:COL.mint}}).filter(x=>x.v).sort((a,b)=>b.v-a.v).map(x=>({...x,f:money(x.v)+' · '+pct(x.v,d.rev)+'%'}));
  const cats=EXP_CATS.map(c=>({l:t('c_'+c),v:d.xs.filter(e=>e.cat===c).reduce((a,e)=>a+(+e.amount||0),0),c:COL.coral})).filter(x=>x.v).sort((a,b)=>b.v-a.v).map(x=>({...x,f:money(x.v)+' · '+pct(x.v,d.exp)+'%'}));
  const calc=t('ptCalcT').replace('{p}',d.pc).replace('{b}',d.byRev?t('ptOfRev'):t('ptOfProfit'));
  return head('partner',(d.name?`<b>${esc(d.name)}</b> · `:'')+t('ptSub'),ro?`<span class="bd ok">👁 ${t('ptRO')}</span>`:(isDir()?`<button class="btn pri" data-act="partnerSet">${t('ptSet')}</button>`:''))+
  (ro?'':`<div class="promo" style="margin-bottom:14px"><span>${t('ptPreview')} ${lang==='tj'?'Шарик ҳама хароҷотро ҳамчун хароҷоти марказ мебинад — бе маълумот, ки кӣ аз кисаи худ пардохт кардааст.':'Партнёр видит все расходы как расходы центра — без информации о том, кто платил из своего кармана.'}</span></div>`)+
  `<div class="tools"><select class="gsel" id="pper" aria-label="${t('period')}">${FPERS().map(([k,l])=>`<option value="${k}" ${k===per?'selected':''}>${l}</option>`).join('')}</select></div>
  <div class="cards">${kpi(t('ptRev'),money(d.rev),perLabel(per),COL.lime)}${kpi(t('ptExp'),money(d.exp),'',COL.coral)}${kpi(t('ptNet'),money(d.net),d.rev?t('margin')+' '+pct(d.net,d.rev)+'%':'',d.net>=0?COL.mint:COL.coral)}${kpi(t('ptShare')+(d.pc?' · '+d.pc+'%':''),money(d.share),d.pc?(d.byRev?t('ptOfRev'):t('ptOfProfit')):t('ptNoSet'),COL.amber)}${kpi(t('ptOurs'),money(d.ours),'',d.ours>=0?COL.mint:COL.coral)}</div>
  <div class="cards">${kpi(t('ptStud'),d.act,t('ptStudSub'),COL.lime)}${kpi(t('ptNew'),d.nw,perLabel(per))}${kpi(t('ptFin'),d.fin,perLabel(per),COL.mint)}</div>
  <div class="panel" style="margin-bottom:16px"><h2>${t('ptCalc')}</h2><p class="sub" style="margin:0">${d.pc?calc:t('ptNoSet')}</p>${d.pc&&!d.byRev&&d.net<0?`<p class="hint" style="color:${COL.coral};margin-top:8px">${t('ptLoss')}</p>`:''}
    <div class="pcalc"><span>${money(d.rev)}</span><i>−</i><span>${money(d.exp)}</span><i>=</i><b>${money(d.net)}</b>${d.pc?`<i>→</i><span>${t('ptShare')}: <b style="color:${COL.amber}">${money(d.share)}</b></span><span>Zihn AI: <b style="color:${COL.mint}">${money(d.ours)}</b></span>`:''}</div></div>
  ${(()=>{const ms=monthKeys(12).reverse().map(k=>({k,...partnerData(k)})).filter(m=>m.rev||m.exp);if(!ms.length)return '';const sm=f=>ms.reduce((a,m)=>a+m[f],0);
    return `<div class="panel" style="margin-bottom:16px"><h2>📅 ${lang==='tj'?'Ҷамъбасти моҳҳо':'Итоги по месяцам'}</h2><p class="sub">${lang==='tj'?'Даромад − хароҷоти марказ = фоидаи соф; аз он ҳиссаи шарик':'Доход − расходы центра = чистая прибыль; от неё — доля партнёра'}${d.pc?' '+d.pc+'%':''}</p>${tbl([lang==='tj'?'Моҳ':'Месяц',{l:t('ptRev'),r:1},{l:t('ptExp'),r:1},{l:t('ptNet'),r:1},{l:t('ptShare'),r:1},{l:'Zihn AI',r:1}],[...ms.map(m=>`<tr>${td(lang==='tj'?'Моҳ':'Месяц',`<b>${fm(m.k)}</b>`)}${td(t('ptRev'),money(m.rev),1)}${td(t('ptExp'),`<span style="color:${COL.coral}">−${money(m.exp)}</span>`,1)}${td(t('ptNet'),`<b style="color:${m.net>=0?COL.mint:COL.coral}">${money(m.net)}</b>`,1)}${td(t('ptShare'),`<b style="color:${COL.amber}">${money(m.share)}</b>`,1)}${td('Zihn AI',money(m.ours),1)}</tr>`),`<tr class="trsum">${td(lang==='tj'?'Моҳ':'Месяц',`<b>${t('total')}</b>`)}${td(t('ptRev'),`<b>${money(sm('rev'))}</b>`,1)}${td(t('ptExp'),`<b style="color:${COL.coral}">−${money(sm('exp'))}</b>`,1)}${td(t('ptNet'),`<b>${money(sm('net'))}</b>`,1)}${td(t('ptShare'),`<b style="color:${COL.amber}">${money(sm('share'))}</b>`,1)}${td('Zihn AI',`<b>${money(sm('ours'))}</b>`,1)}</tr>`])}</div>`})()}
  ${per!=='all'&&act.length?`<div class="panel" style="margin-bottom:16px"><h2>${t('daysH')}</h2><p class="sub">${perLabel(per)}</p>${dayChart(days)}</div>`:''}
  <div class="g2"><div class="panel"><h2>${t('ptRevC')}</h2><p class="sub">${perLabel(per)}</p>${byC.length?hbars(byC):`<p class="sub">${t('none')}</p>`}</div>
  <div class="panel"><h2>${t('ptExpC')}</h2><p class="sub">${perLabel(per)}</p>${cats.length?hbars(cats):`<p class="sub">${t('none')}</p>`}</div></div>
  <div class="panel"><h2>${t('ptExpList')}</h2><p class="sub">${perLabel(per)}</p>${d.xs.length?tbl([t('date'),t('dir'),t('category'),t('whatFor'),{l:t('sum'),r:1}],[...d.xs.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(e=>`<tr>${td(t('date'),fd(e.date))}${td(t('dir'),`<span class="bd">${t('d_'+expDir(e))}</span>`)}${td(t('category'),t('c_'+e.cat))}${td(t('whatFor'),esc(e.note||'—'))}${td(t('sum'),`<span style="color:${COL.coral}">−${money(e.amount)}</span>`,1)}</tr>`),`<tr class="trsum">${td(t('date'),`<b>${t('total')}</b>`)}${td(t('dir'),'')}${td(t('category'),'')}${td(t('whatFor'),'')}${td(t('sum'),`<b style="color:${COL.coral}">−${money(d.exp)}</b>`,1)}</tr>`]):`<p class="sub">${t('none')}</p>`}</div>`+docsPanel();
};
after.partner=()=>{$('#pper')?.addEventListener('change',e=>{P.pper=e.target.value;render()});
  if(P.docs===undefined)docsLoad();
  $('#docUp')?.addEventListener('change',e=>docUpload(e.target.files[0]));
  document.querySelectorAll('[data-docopen]').forEach(b=>b.addEventListener('click',()=>docOpen(b.dataset.docopen)));
  document.querySelectorAll('[data-docdel]').forEach(b=>b.addEventListener('click',()=>confirmDel(async()=>{const id=b.dataset.docdel;
    try{if(TOK)await rpc('sys_doc_del',{p_token:TOK,p_id:id});else P.demoDocs=P.demoDocs.filter(x=>x.id!==id);await docsLoad(true);render()}catch(e){toast('⚠ '+e.message)}})))};

/* оплаты: администратор */
VIEWS.payments=()=>{
  const mk=monthKeys(6).reverse(),per=P.per&&P.per!=='all'?P.per:ym(TODAY),tab=P.ft==='debt'?'debt':'pay';
  const todaySum=DB.pays.filter(p=>p.date===TODAY).reduce((a,p)=>a+p.amount,0),mcount=DB.pays.filter(p=>inPeriod(p.date,per)).length;
  const debtors=DB.enr.map(payInfo).filter(p=>p.state==='over');
  return head('payments',t('paySub'),`<button class="btn pri" data-act="newPay">+ ${t('addPay')}</button>`)+
  `<div class="cards">${kpi(t('todayPays'),money(todaySum),fdy(TODAY),COL.lime)}${kpi(t('monthPays'),mcount,fm(per))}${kpi(t('debtList'),debtors.length,money(debtors.reduce((a,p)=>a+p.amount,0)),COL.amber)}</div>
  <div class="tools"><div class="chips">${['pay','debt'].map(k=>`<button class="chip ${tab===k?'on':''}" data-ft="${k}">${k==='pay'?t('payList'):t('debtList')}</button>`).join('')}</div>${tab==='pay'?`<select class="gsel" id="per" aria-label="${t('period')}">${mk.map(k=>`<option value="${k}" ${k===per?'selected':''}>${fm(k)}</option>`).join('')}</select>`:''}</div>`+
  (tab==='pay'?payTable(per):debtTable());
};
after.payments=after.finance;

/* ================= ЗАЯВКИ С САЙТА (онлайн-база) ================= */
const CFG=window.ZIHN_CFG||{},ONLINE=!!(CFG.supabaseUrl&&CFG.supabaseKey);
/* ================= ОНЛАЙН-БАЗА (Supabase) =================
   Когда config.js заполнен, система работает через общую базу: вход проверяет сервер,
   все устройства видят одни данные. Каждая запись (студент, оценка, оплата…) — отдельная строка;
   на сервер уходят только изменённые записи, раз в 15 секунд подтягиваются чужие изменения.
   Без config.js (предпросмотр, портфолио) система работает на демо-данных в браузере. */
const CLOUD=ONLINE,SB=(CFG.supabaseUrl||'').replace(/\/$/,''),CKEY='zihn-cloud-db',SKEY='zihn-cloud-snap',RKEY='zihn-cloud-rev',TKEY='zihn-tok';
const sbH=()=>({apikey:CFG.supabaseKey,...(/^eyJ/.test(CFG.supabaseKey||'')?{Authorization:'Bearer '+CFG.supabaseKey}:{})});
let TOK=null,CUR=0,SNAP=new Map();
try{if(CLOUD){TOK=localStorage.getItem(TKEY);CUR=+localStorage.getItem(RKEY)||0}}catch(e){}
async function rpc(fn,args){
  const r=await fetch(SB+'/rest/v1/rpc/'+fn,{method:'POST',headers:{...sbH(),'Content-Type':'application/json'},body:JSON.stringify(args)});
  if(!r.ok){let m='HTTP '+r.status;try{const j=await r.json();m=j.message||m}catch(e){}throw new Error(m)}
  const txt=await r.text();return txt?JSON.parse(txt):null;
}
async function upFile(path,blob,type){
  const r=await fetch(SB+'/storage/v1/object/zihn/'+path,{method:'POST',headers:{...sbH(),'Content-Type':type||'application/octet-stream'},body:blob});
  if(!r.ok){let m='HTTP '+r.status;try{const j=await r.json();m=j.message||j.error||m}catch(e){}throw new Error(m)}
  return SB+'/storage/v1/object/public/zihn/'+path;
}
const COLLS=['contribs','incs','orders','users','courses','groups','students','enr','grades','hw','subs','pays','exps','leads','news','jobs','apps','branches','certs','shop','library','moments'];
const hsh=x=>{let h=0x811c9dc5;for(let i=0;i<x.length;i++){h^=x.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(36)+'.'+x.length.toString(36)};
function rowsOf(db){
  const m=new Map();
  for(const c of COLLS)for(const x of db[c]||[])m.set(c+':'+x.id,{coll:c,id:String(x.id),data:x});
  for(const k in db.att||{})m.set('att:'+k,{coll:'att',id:k,data:db.att[k]});
  if(db.tpl)m.set('meta:tpl',{coll:'meta',id:'tpl',data:db.tpl});
  if(db.published)m.set('meta:pub',{coll:'meta',id:'pub',data:db.published});
  if(db.bak)m.set('meta:bak',{coll:'meta',id:'bak',data:db.bak});
  if(db.partner)m.set('meta:partner',{coll:'meta',id:'partner',data:db.partner});
  return m;
}
const emptyShell=()=>({seq:1000,demo:false,v3:true,v4:true,contribs:[],users:[],courses:[],groups:[],students:[],enr:[],att:{},grades:[],hw:[],subs:[],pays:[],exps:[],leads:[],orders:[],incs:[],news:[],jobs:[],apps:[],branches:[],shop:[],certs:[],library:[],moments:[]});
function freshDB(){const x=seed();x.v3=true;migrate(x);
  return {...emptyShell(),courses:x.courses,shop:x.shop,tpl:x.tpl,news:x.news,jobs:x.jobs,branches:x.branches.slice(0,1),seq:x.seq,
    users:[{id:1,login:'rahbar',pass:DEMO_PASS,role:'director',name:'Руководитель Zihn',phone:'',setup:1}]}}
function ensureShape(){const e=emptyShell();for(const k in e)if(DB[k]==null)DB[k]=e[k];if(!DB.tpl&&DB.courses.length)DB.tpl=defaultTpl(DB)}
function persist(){try{localStorage.setItem(TKEY,TOK||'');localStorage.setItem(RKEY,String(CUR));localStorage.setItem(SKEY,JSON.stringify([...SNAP]));localStorage.setItem(CKEY,JSON.stringify(DB))}catch(e){}}
function applyRows(rows){
  for(const r of rows){const k=r.coll+':'+r.id;
    if(r.coll==='att'){if(r.deleted)delete DB.att[r.id];else DB.att[r.id]=r.data}
    else if(r.coll==='meta'){if(r.id==='tpl'&&!r.deleted)DB.tpl=r.data;else if(r.id==='pub')DB.published=r.deleted?null:r.data;else if(r.id==='bak')DB.bak=r.deleted?null:r.data;else if(r.id==='partner')DB.partner=r.deleted?null:r.data}
    else{const a=DB[r.coll]||(DB[r.coll]=[]),i=a.findIndex(x=>String(x.id)===r.id);if(r.deleted){if(i>=0)a.splice(i,1)}else if(i>=0)a[i]=r.data;else a.push(r.data)}
    if(r.deleted)SNAP.delete(k);else SNAP.set(k,hsh(JSON.stringify(r.data)));
  }
  if(ME)ME=DB.users.find(u=>u.id===ME.id)||ME;
  return rows.length;
}
async function cloudPush(){
  const cur=rowsOf(DB),rows=[],hs=[];
  for(const [k,r] of cur){const h=hsh(JSON.stringify(r.data));if(SNAP.get(k)!==h){rows.push(r);hs.push([k,h])}}
  /* защита данных: удаляем на сервере только записи известных видов и не больше разумного числа за раз.
     Если обновление системы или сбой вдруг «потеряет» много записей, сервер их не тронет. */
  const dels=[];for(const k of SNAP.keys())if(!cur.has(k)){const p=k.indexOf(':'),c=k.slice(0,p);if(COLLS.includes(c)||c==='att')dels.push([c,k.slice(p+1),k])}
  const bulk=dels.length>25&&dels.length>SNAP.size*0.2;
  if(bulk){console.warn('Zihn: массовое удаление остановлено',dels.length);CUR=0;/* следующая загрузка вернёт записи с сервера */if(!P.bulkWarned){P.bulkWarned=1;toast('⚠ '+(lang==='tj'?'Нест кардани '+dels.length+' сабт қатъ карда шуд — маълумот дар сервер боқӣ мемонад':'Удаление '+dels.length+' записей остановлено — данные на сервере сохранены'))}}
  else dels.forEach(([c,id,k])=>{rows.push({coll:c,id,deleted:true});hs.push([k,null])});
  for(let i=0;i<rows.length;i+=300){await rpc('sys_push',{p_token:TOK,p_rows:rows.slice(i,i+300)});
    hs.slice(i,i+300).forEach(([k,h])=>{if(h==null)SNAP.delete(k);else SNAP.set(k,h)})}
  if(rows.length)persist();return rows.length;
}
async function cloudPull(){const res=await rpc('sys_pull',{p_token:TOK,p_after:CUR});const n=applyRows(res.rows||[]);CUR=res.rev||CUR;if(n)persist();return n}
let pushT=null,busy=false,again=false,needRender=false;
function schedulePush(){if(!TOK)return;setNet('sync');clearTimeout(pushT);pushT=setTimeout(cloudSync,600)}
function softRender(){const a=document.activeElement;if($('#ov').classList.contains('on')||(a&&a.closest&&a.closest('#main')&&/INPUT|TEXTAREA|SELECT/.test(a.tagName))){needRender=true;return}needRender=false;render()}
async function cloudSync(){
  if(!TOK)return;if(busy){again=true;return}busy=true;
  try{await cloudPush();const n=await cloudPull();setNet('on');if(n||needRender)softRender()}
  catch(e){if(/auth/i.test(e.message)){cloudLogout(true);return}setNet('off',e.message)}
  finally{busy=false;if(again){again=false;schedulePush()}}
}
setInterval(()=>{if(TOK&&ME)cloudSync()},15000);
function setNet(st,msg){const el=$('#net');if(!el)return;el.hidden=!CLOUD||!ME;el.className='net '+st;el.title=msg||'';el.textContent=st==='on'?t('netOn'):st==='sync'?t('netSync'):t('netOff')}
async function cloudLogin(l,p){
  const r=await rpc('sys_login',{p_login:l.trim(),p_pass:p});if(!r||!r.token)return false;
  TOK=r.token;CUR=0;SNAP=new Map();
  if(r.bootstrap)DB=freshDB();else{DB=emptyShell();const res=await rpc('sys_pull',{p_token:TOK,p_after:0});applyRows(res.rows||[]);CUR=res.rev||0}
  ensureShape();ME=DB.users.find(u=>u.id===r.user_id)||null;
  try{localStorage.setItem('zihn-sys-me',r.user_id)}catch(e){}
  persist();if(r.bootstrap)await cloudPush();setNet('on');
  return !!ME;
}
function cloudLogout(expired){const tok=TOK;TOK=null;P.docs=undefined;CUR=0;SNAP=new Map();DB=emptyShell();ME=null;
  try{[TKEY,RKEY,SKEY,CKEY,'zihn-sys-me'].forEach(k=>localStorage.removeItem(k))}catch(e){}
  if(tok&&!expired)rpc('sys_logout',{p_token:tok}).catch(()=>{});
  location.hash='';render();if(expired)toast(t('sessEnd'))}
function cloudBoot(){
  DB=emptyShell();
  if(TOK){try{DB=JSON.parse(localStorage.getItem(CKEY))||DB;SNAP=new Map(JSON.parse(localStorage.getItem(SKEY)||'[]'))}catch(e){}ensureShape();
    const mid=+localStorage.getItem('zihn-sys-me');ME=DB.users.find(u=>u.id===mid)||null;
    if(!ME&&DB.users.length===0){/* кэш пуст — загрузим всё заново */CUR=0}}
  try{const b=localStorage.getItem('zihn-br');P.br=!b||b==='all'?'all':+b;if(P.br!=='all'&&!DB.branches.some(x=>x.id===P.br))P.br='all'}catch(e){}
  render();
  if(TOK)cloudSync().then(()=>{if(!ME&&TOK){const mid=+localStorage.getItem('zihn-sys-me');ME=DB.users.find(u=>u.id===mid)||null;render()}syncLeads(false)});
}

/* удалённая заявка/заказ/отклик скрывается и на сервере — при синхронизации она больше не вернётся */
function leadHide(ids){DB.leadGone=[...new Set([...(DB.leadGone||[]),...ids])];DB.leadHidePend=[...new Set([...(DB.leadHidePend||[]),...ids])];leadHideFlush()}
async function leadHideFlush(){const ids=DB.leadHidePend||[];if(!ids.length||!TOK||!ONLINE)return;try{await rpc('sys_lead_hide',{p_token:TOK,p_ids:ids});DB.leadHidePend=(DB.leadHidePend||[]).filter(x=>!ids.includes(x));saveDB()}catch(e){}}
const staffKey=()=>{try{return localStorage.getItem('zihn-staff-key')||''}catch(e){return ''}};
let syncing=false,lastSync=null,syncErr='';
async function syncLeads(manual){
  if(!ONLINE||!(TOK||staffKey())||!ME||!STAFF_ROLES.includes(ME.role)||syncing)return null;
  syncing=true;syncErr='';
  try{
    const rows=TOK?await rpc('sys_leads',{p_token:TOK,p_after:DB.leadSync||0}):await rpc('get_leads',{p_key:staffKey(),p_after:DB.leadSync||0});let n=0;
    let no=0,na=0;if(!DB.orders)DB.orders=[];
    leadHideFlush();const gone=new Set(DB.leadGone||[]);
    for(const x of rows){const kind=x.kind||'course',dd=x.data||{};
      if(gone.has(x.id)){DB.leadSync=Math.max(DB.leadSync||0,x.id);continue}
      if(DB.leads.some(l=>l.remoteId===x.id)||DB.orders.some(l=>l.remoteId===x.id)||DB.apps.some(l=>l.remoteId===x.id)){DB.leadSync=Math.max(DB.leadSync||0,x.id);continue}
      if(kind==='order'){DB.orders.push({id:5e15+x.id,remoteId:x.id,no:dd.no||'',name:x.name,phone:x.phone,items:dd.items||[],sum:+dd.sum||0,delivery:dd.delivery||'',pay:dd.pay||'',status:'new',date:ds(new Date(x.created_at)),branchId:DB.branches[0]?.id});no++;DB.leadSync=Math.max(DB.leadSync||0,x.id);continue}
      if(kind==='job'){DB.apps.push({id:5e15+x.id,remoteId:x.id,jobId:dd.jobId||null,jobTitle:dd.job||'',name:x.name,phone:x.phone,email:dd.email||'',about:dd.about||'',link:dd.link||'',file:dd.file||'',fileUrl:x.file_url||'',status:'new',date:ds(new Date(x.created_at))});na++;DB.leadSync=Math.max(DB.leadSync||0,x.id);continue}
      const c=DB.courses.find(c=>c.name===x.course);
      DB.leads.push({id:5e15+x.id,remoteId:x.id,name:x.name,phone:x.phone,courseId:c?c.id:null,branchId:DB.branches[0]?.id,source:x.data&&x.data.source==='telegram'?'tg':x.data&&x.data.source==='app'?'app':'site',status:'new',date:ds(new Date(x.created_at)),note:[x.format,x.who==='Ребёнок'?(lang==='tj'?'барои фарзанд':'для ребёнка'):'',x.note].filter(Boolean).join(' · '),event:dd.event||null,ticket:dd.ticket||null,insta:dd.insta||null,instaUser:dd.instaUser||null});n++;
      DB.leadSync=Math.max(DB.leadSync||0,x.id)}
    lastSync=new Date();if(n||no||na){saveDB();toast([n?(lang==='tj'?'Аризаҳои нав аз сайт: ':'Новые заявки с сайта: ')+n:'',no?t('newOrders')+no:'',na?t('newApps')+na:''].filter(Boolean).join(' · '))}else if(manual)toast(t('syncNone'));
    if(n||no||na||manual)render();return n+no+na;
  }catch(e){syncErr=String(e.message||e);if(manual){toast('⚠ '+syncErr);render()}return null}
  finally{syncing=false}
}
setInterval(()=>syncLeads(false),60000);

/* ================= ОТЧЁТЫ ================= */
const rt=k=>(T[lang].rp||T.ru.rp)[k];
const PERIODS={day:1,week:7,month:30,q:91,h:182,year:365};
VIEWS.reports=()=>{
  const pk=P.rp||'month',E=P.re&&P.re<=TODAY?P.re:TODAY,S=addD(E,-(PERIODS[pk]-1)),secs=P.rs||{s1:1,s2:1,s3:1,s4:1,s5:1,s6:1};P.rs=secs;
  const inP=d=>d&&d>=S&&d<=E;
  const nE=DB.enr.filter(e=>inP(e.date)),fE=DB.enr.filter(e=>e.status==='finished'&&inP(e.endDate)),dE=DB.enr.filter(e=>e.status==='dropped'&&inP(e.endDate));
  const actEnd=new Set(DB.enr.filter(e=>e.date<=E&&(e.status==='active'||(e.endDate&&e.endDate>E))).map(e=>e.studentId)).size;
  const pays=DB.pays.filter(p=>inP(p.date)).sort((a,b)=>a.date.localeCompare(b.date)),exps=DB.exps.filter(p=>inP(p.date)).sort((a,b)=>a.date.localeCompare(b.date));
  const rev=pays.reduce((a,p)=>a+p.amount,0),exp=exps.reduce((a,p)=>a+p.amount,0);
  const leads=DB.leads.filter(l=>inP(l.date));
  let ap=0,an=0;for(const k in DB.att){const [,d]=k.split('|');if(!inP(d))continue;an++;if(DB.att[k]==='p'||DB.att[k]==='l')ap++}
  const gr=DB.grades.filter(g=>inP(g.date)),avg=gr.length?Math.round(gr.reduce((a,g)=>a+g.value,0)/gr.length):null;
  const debtors=DB.enr.map(e=>({e,pi:payInfo(e)})).filter(x=>x.pi.state==='over');
  const rno='ZR-'+E.replace(/-/g,'')+'-'+pk.toUpperCase();
  const row=(cells,cls='')=>`<tr class="${cls}">${cells.map((c,i)=>`<td class="${typeof c==='number'||/сом\.|%$/.test(String(c))?'n':''}">${c}</td>`).join('')}</tr>`;
  const table=(heads,rows,foot)=>rows.length?`<table><thead><tr>${heads.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody>${foot?`<tfoot>${foot}</tfoot>`:''}</table>`:`<p class="nil">${rt('none')}</p>`;
  const sname=id=>esc(stuName(byId('students',id))),gname=id=>{const g=byId('groups',id);return g?esc(g.name+' · '+courseOf(g).name):'—'};
  const kv=(l,v)=>`<div class="kv"><span>${l}</span><b>${v}</b></div>`;
  let doc=`<header class="rh"><div><div class="rlogo">Zihn<sup>ai</sup></div><div class="rc">${rt('center')}</div></div><div class="rmeta"><div>${rt('no')}: <b>${rno}</b></div><div>${rt('made')}: ${fdy(TODAY)}</div><div>${rt('by')}: ${esc(ME.name)}</div></div></header>
  <h1 class="rt">${rt('title')}</h1><p class="rp">${rt('period')}: <b>${fdy(S)}${S!==E?' — '+fdy(E):''}</b> · ${rt('p_'+pk)}</p>`;
  let n=0;const H=k=>`<h2>${++n}. ${rt(k)}</h2>`;
  if(secs.s1)doc+=`<section>${H('s1')}<div class="kvs">${kv(rt('activeEnd'),actEnd)}${kv(rt('newEnr'),nE.length)}${kv(rt('fin'),fE.length)}${kv(rt('drop'),dE.length)}${kv(rt('rev'),money(rev))}${kv(rt('exp'),money(exp))}${kv(rt('profit'),money(rev-exp))}${kv(rt('debt'),money(debtors.reduce((a,x)=>a+x.pi.amount,0)))}${kv(rt('leads'),leads.length)}${kv(rt('conv'),leads.filter(l=>l.status==='enrolled').length)}${kv(rt('att'),an?pct(ap,an)+'%':'—')}${kv(rt('avg'),avg==null?'—':avg+'/100')}</div></section>`;
  if(secs.s2)doc+=`<section>${H('s2')}<h3>${rt('newList')} · ${nE.length}</h3>${table(['№',t('fullName'),t('group'),t('date')],nE.map((e,i)=>row([i+1,sname(e.studentId),gname(e.groupId),fdy(e.date)])))}
    <h3>${rt('finList')} · ${fE.length}</h3>${table(['№',t('fullName'),t('group'),t('date')],fE.map((e,i)=>row([i+1,sname(e.studentId),gname(e.groupId),fdy(e.endDate)])))}
    <h3>${rt('dropList')} · ${dE.length}</h3>${table(['№',t('fullName'),t('group'),rt('stage'),rt('reason'),t('date')],dE.map((e,i)=>row([i+1,sname(e.studentId),gname(e.groupId),t('st_'+dropStage(e)),e.reason?t('why_'+e.reason):'—',fdy(e.endDate)])))}</section>`;
  if(secs.s3)doc+=`<section>${H('s3')}${table([t('group'),t('teacher'),rt('studs'),rt('lessons'),rt('att'),rt('avg')],DB.groups.map(g=>{let p=0,c=0;for(const k in DB.att){const [gid,d]=k.split('|');if(+gid!==g.id||!inP(d))continue;c++;if(DB.att[k]==='p'||DB.att[k]==='l')p++}const ls=sessions(g).filter(inP).length,gg=gr.filter(x=>x.groupId===g.id);if(!ls&&!c)return '';return row([gname(g.id),esc(byId('users',g.teacherId)?.name||'—'),groupEnr(g.id).filter(e=>e.date<=E&&!(e.endDate&&e.endDate<S)).length,ls,c?pct(p,c)+'%':'—',gg.length?Math.round(gg.reduce((a,x)=>a+x.value,0)/gg.length)+'/100':'—'])}).filter(Boolean))}</section>`;
  if(secs.s4){
    const byC=DB.courses.map(c=>{const gs=DB.groups.filter(g=>g.courseId===c.id).map(g=>g.id),r=pays.filter(p=>gs.includes(p.groupId)).reduce((a,p)=>a+p.amount,0),x=exps.filter(p=>p.courseId===c.id).reduce((a,p)=>a+p.amount,0);return row([esc(c.name),money(r),money(x),money(r-x)])});
    const gen=exps.filter(p=>!p.courseId).reduce((a,p)=>a+p.amount,0);
    doc+=`<section>${H('s4')}<h3>${rt('byCourse')}</h3>${table([t('course'),rt('rev'),rt('exp'),rt('profit')],byC.concat(gen?[row([lang==='tj'?'Хароҷоти умумӣ':'Общие расходы центра','—',money(gen),money(-gen)])]:[]),row([`<b>${rt('total')}</b>`,`<b>${money(rev)}</b>`,`<b>${money(exp)}</b>`,`<b>${money(rev-exp)}</b>`]))}
    <div class="two"><div><h3>${rt('byMethod')}</h3>${table([t('method'),t('sum')],METH.map(m=>{const v=pays.filter(p=>p.method===m).reduce((a,p)=>a+p.amount,0);return v?row([t('m_'+m),money(v)]):''}).filter(Boolean))}</div>
    <div><h3>${rt('byCat')}</h3>${table([t('category'),t('sum')],EXP_CATS.map(c=>{const v=exps.filter(p=>p.cat===c).reduce((a,p)=>a+p.amount,0);return v?row([t('c_'+c),money(v)]):''}).filter(Boolean))}</div></div>
    <h3>${rt('payList')} · ${pays.length}</h3>${table(['№',t('date'),t('student'),t('group'),t('method'),t('sum')],pays.map((p,i)=>row([i+1,fdy(p.date),sname(p.studentId),gname(p.groupId),t('m_'+p.method),money(p.amount)])),row(['','','','','<b>'+rt('total')+'</b>','<b>'+money(rev)+'</b>']))}
    <h3>${rt('expList')} · ${exps.length}</h3>${table(['№',t('date'),t('category'),t('note'),t('course'),t('sum')],exps.map((p,i)=>row([i+1,fdy(p.date),t('c_'+p.cat),esc(p.note||''),esc(byId('courses',p.courseId)?.name||'—'),money(p.amount)])),row(['','','','','<b>'+rt('total')+'</b>','<b>'+money(exp)+'</b>']))}</section>`;
  }
  if(secs.s5)doc+=`<section>${H('s5')}${table(['№',t('fullName'),t('phone'),t('group'),t('due'),t('debt')],debtors.map((x,i)=>row([i+1,sname(x.e.studentId),esc(byId('students',x.e.studentId)?.phone||''),gname(x.e.groupId),fdy(x.pi.date),money(x.pi.amount)])),row(['','','','','<b>'+rt('total')+'</b>','<b>'+money(debtors.reduce((a,x)=>a+x.pi.amount,0))+'</b>']))}</section>`;
  if(secs.s6)doc+=`<section>${H('s6')}<div class="two"><div><h3>${rt('byStatus')}</h3>${table([t('status'),'#'],LSTAT.map(st=>row([t('l_'+st),leads.filter(l=>l.status===st).length])))}</div><div><h3>${rt('bySource')}</h3>${table([t('source'),'#'],SRC.map(sr=>row([t('src_'+sr),leads.filter(l=>l.source===sr).length])))}</div></div></section>`;
  doc+=`<div class="signs"><div>${rt('sign1')}<span></span><small>${lang==='tj'?'имзо / ному насаб':'подпись / ФИО'}</small></div><div>${rt('sign2')}<span></span><small>${lang==='tj'?'имзо / ному насаб':'подпись / ФИО'}</small></div><div>${rt('signDate')}<span></span><small>&nbsp;</small></div></div><footer class="rf">${rt('page')} · ${rno}</footer>`;
  return `<div class="no-print">${head('reports',rt('sub'),`<button class="btn" data-act="printReport">${rt('pdf')}</button><button class="btn pri" data-act="printReport">🖨 ${rt('print')}</button>`)}
  <div class="tools"><div class="chips">${Object.keys(PERIODS).map(k=>`<button class="chip ${pk===k?'on':''}" data-rp="${k}">${rt('p_'+k)}</button>`).join('')}</div><label style="margin:0;display:flex;align-items:center;gap:8px;flex:0 1 auto">${rt('end')}<input type="date" id="re" value="${E}" max="${TODAY}" style="width:auto"></label></div>
  <div class="chips" style="margin-bottom:12px">${['s1','s2','s3','s4','s5','s6'].map(k=>`<button class="chip ${secs[k]?'on':''}" data-rsec="${k}">${secs[k]?'✓ ':''}${rt(k)}</button>`).join('')}</div><p class="hint" style="margin-bottom:14px">${rt('pdfHint')}</p></div>
  <article class="paper" id="paper">${doc}</article>`;
};
after.reports=()=>{$('#re')?.addEventListener('change',e=>{P.re=e.target.value;render()})};

VIEWS.content=()=>{
  const tab=P.ct||'news';
  const list=tab==='apps'?DB.apps.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(a=>`<tr>${td(t('date'),fd(a.date))}${td(t('fullName'),`<b>${esc(a.name)}</b><br><span class="num" style="color:var(--mute)">${esc(a.phone)}</span>`)}${td(t('jobs'),esc(byId('jobs',a.jobId)?.title||a.jobTitle||'—'))}${td(t('note'),`<span title="${esc(a.about)}">${esc(String(a.about||'').slice(0,160))}${String(a.about||'').length>160?'…':''}</span>${a.email?`<br><span class="hint">${esc(a.email)}</span>`:''}${a.link?`<br><a href="${esc(a.link)}" target="_blank" rel="noopener">${esc(a.link)}</a>`:''}`)}${td(t('cv'),a.fileUrl?`<a class="btn sm" href="${esc(a.fileUrl)}" target="_blank" rel="noopener">📎 ${esc(a.file||'CV')}</a>`:`<span class="num">${esc(a.file||'—')}</span>`)}${td(t('status'),`<select class="gsel" data-app="${a.id}" aria-label="${t('status')}">${opts(['new','viewed','invited','rejected'],a.status,x=>({new:t('l_new'),viewed:lang==='tj'?'Дида шуд':'Просмотрен',invited:lang==='tj'?'Даъват шуд':'Приглашён',rejected:t('l_lost')})[x])}</select>`)}${td('',editBtns('',`data-del="apps:${a.id}"`),1)}</tr>`)
   :DB[tab].slice().sort((a,b)=>b.date.localeCompare(a.date)).map(n=>`<tr>${td(t('date'),fd(n.date))}${td(t('title'),`<b>${esc(n.title)}</b>`)}${td(t('text'),esc(n.text))}${td('',editBtns(`data-act="newContent" data-id="${n.id}"`,`data-del="${tab}:${n.id}"`),1)}</tr>`);
  return head('content',t('contentSub'),tab!=='apps'?`<button class="btn pri" data-act="newContent">+ ${tab==='news'?t('addNews'):t('addJob')}</button>`:'')+
  `<div class="chips" style="margin-bottom:12px">${['news','jobs','apps'].map(k=>`<button class="chip ${tab===k?'on':''}" data-ct="${k}">${t(k)} · ${DB[k].length}</button>`).join('')}</div>`+
  (tab==='apps'?tbl([t('date'),t('fullName'),t('jobs'),t('note'),t('cv'),t('status'),''],list):tbl([t('date'),t('title'),t('text'),''],list));
};

VIEWS.staff=()=>{
  const us=DB.users.filter(u=>!['student','parent'].includes(u.role));
  return head('staff',t('staffSub'),`${expBtn('staff')}<button class="btn pri" data-act="newUser">+ ${t('addUser')}</button>`)+
  `<div class="cards">${['director','manager','admin','accountant','teacher',...(us.some(u=>u.role==='partner')?['partner']:[])].map(r=>kpi(t('r_'+r),us.filter(u=>u.role===r).length,t('rd_'+r))).join('')}</div>`+
  tbl([t('fullName'),t('role'),t('login'),t('phone'),''],us.map(u=>`<tr>${td(t('fullName'),`<span class="who">${ava(u,'sm')}<b>${esc(u.name)}</b></span>`)}${td(t('role'),`<span class="bd">${t('r_'+u.role)}</span>`)}${td(t('login'),`<span class="num">${esc(u.login)}</span>`)}${td(t('phone'),`<span class="num">${esc(u.phone||'')}</span>`)}${td('',`<span class="rowacts"><button class="btn sm wa" data-cred="${u.id}">${t('sendAccess')}</button><button class="btn sm" data-pw="${u.id}">${t('resetPass')}</button>${editBtns(`data-act="newUser" data-id="${u.id}"`,u.id!==ME.id?`data-del="users:${u.id}"`:'')}</span>`,1)}</tr>`));
};

const okLogin=l=>/^[a-z0-9][a-z0-9._-]{2,}$/i.test(l);
const profPanel=()=>{const staff=!['student','parent','partner'].includes(ME.role),st=ME.studentId&&byId('students',ME.studentId);
  const avBlock=`<div class="phf big">${ava(ME,'xl')}<div><b style="font-size:18px">${esc(ME.name)}</b><span class="meta" style="margin:2px 0 10px">${t('r_'+ME.role)}${ME.branchId&&STAFF_ROLES.includes(ME.role)?' · '+esc(brName(ME.branchId)):''}</span><div class="rowacts"><label class="btn sm pri" style="margin:0">${ME.av?t('chPhoto'):t('upPhoto')}<input type="file" id="myAv" accept="image/*" hidden></label>${ME.av?`<button type="button" class="btn sm" id="myAvRm">${t('rmPhoto')}</button>`:''}</div></div></div>`;
  return `<div class="panel"><h2>${t('profile')}</h2>${avBlock}${needSetup()?`<div class="promo" style="margin:10px 0"><span>${t('regSub')}</span> <button class="btn sm pri" data-act="setup">${t('regBtn')}</button></div>`:''}${staff?`<p class="sub">${t('profSub')}</p><form id="profF" novalidate><div class="f2">${inp('pf1',t('first'),'text',ME.name.split(' ')[0])}${inp('pf2',t('last'),'text',ME.name.split(' ').slice(1).join(' '),false)}${inp('pf3',t('phone'),'tel',ME.phone||'',false,'placeholder="+992"')}${inp('pf4',t('login'),'text',ME.login,true,'autocomplete="off" autocapitalize="none"')}</div><p class="err" id="pfErr"></p><div class="fa"><button class="btn pri">${t('save')}</button></div></form>`
  :`<div class="lc"><b>${esc(ME.name)}</b><span class="meta" style="margin:0">${st&&ME.role==='student'?t('myId')+': ':t('login')+': '}<span class="idt num">${esc(ME.login)}</span></span></div><p class="hint">${t('idLogin')}</p>`}</div>`};
VIEWS.settings=()=>`${head('settings',t('setSub'))}<div class="g2">${profPanel()}<div class="panel"><h2>${t('myPass')}</h2><form id="myPw" novalidate><label for="cp">${t('curPass')}</label><input id="cp" type="password" required autocomplete="current-password"><label for="np">${t('newPass')}</label><input id="np" type="password" required autocomplete="new-password"><ul class="rules" id="rules">${['len','up','low','dig'].map(k=>`<li data-r="${k}">${t('pr_'+k)}</li>`).join('')}</ul><p class="err" id="pwErr"></p><div class="fa"><button class="btn pri">${t('save')}</button></div></form>
  <h2 style="margin-top:26px">${t('language')}</h2><div class="lang" style="margin-top:12px">${['tj','ru'].map(l=>`<button type="button" data-lang="${l}" class="${l===lang?'on':''}">${l.toUpperCase()}</button>`).join('')}</div></div>
  ${ONLINE&&TOK?tgPanel():''}
  ${isOwner()&&ONLINE&&!TOK?`<div class="panel"><h2>${t('publish')}</h2><form id="okf"><label for="okey">${t('ownerKey')}</label><input id="okey" type="password" autocomplete="off" value="${esc(ownerKey())}"><div class="fa"><button class="btn pri">${t('save')}</button></div></form></div>`:''}
  ${['director','manager','admin'].includes(ME.role)&&!TOK?`<div class="panel"><h2>${t('syncH')}</h2><p class="sub">${ONLINE?t('syncOn'):t('syncOff')}</p>${ONLINE?`<form id="skf"><label for="skey">${t('staffKey')}</label><input id="skey" type="password" autocomplete="off" value="${esc(staffKey())}"><div class="fa"><button class="btn pri">${t('syncNow')}</button></div></form><p class="hint">${lastSync?t('syncLast')+': '+lastSync.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}):''}${syncErr?' · ⚠ '+esc(syncErr):''}</p>`:''}</div>`:''}
  ${isOwner()&&TOK?`<div class="panel"><h2>🗄 ${t('archH')}</h2><p class="sub">${t('archP')}</p>${DB.bak?`<p class="hint">${t('archLast')}: ${new Date(DB.bak).toLocaleString('ru-RU',{day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit'})}</p>`:''}<div class="fa"><button class="btn pri" data-act="archive">⬇ ${t('archBtn')}</button></div>
  <h2 style="margin-top:22px">🌙 ${t('snapH')}</h2><p class="sub">${t('snapP')}</p>${(P.snaps||[]).length?`<div class="snaps">${P.snaps.slice(0,40).map(x=>`<div class="snap"><span class="num">${fd(x.day)}</span><span class="hint">${x.rows} ${lang==='tj'?'сабт':'записей'}</span><button class="btn sm" data-act="snapGet" data-day="${x.day}">⬇ ${t('snapDl')}</button></div>`).join('')}</div>`:`<p class="hint">${P.snapsDone?'—':'…'}</p>`}</div>`:''}
  ${isDir()?`<div class="panel"><h2>${t('backup')}</h2><p class="sub">${t('dataNote')}</p><div class="fa"><button class="btn" data-act="export">${t('exportJ')}</button><button class="btn" data-act="copyAll">${t('copyJ')}</button><label class="btn" style="margin:0">${t('importJ')}<input type="file" id="imp" accept=".json" hidden></label></div>
  ${TOK?'':`<h2 style="margin-top:24px">${t('clearAll')}</h2><p class="sub">${t('clearHint')}</p><div class="fa"><button class="btn dan" data-act="clear">${t('clearAll')}</button><button class="btn" data-act="resetDemo">${t('resetDemo')}</button></div>`}</div>`:''}</div>`;
/* ---------- Telegram-бот: подключение и привязка ---------- */
async function loadTg(){try{P.tg=await rpc('sys_tg_status',{p_token:TOK})||{}}catch(e){P.tg={err:1}}if(['#settings','#me',''].includes(location.hash)||location.hash==='#'+(NAV[ME?.role]||[])[0])render()}
const tgPanel=()=>{const g=P.tg,own=isDir();
  const form=`<form id="tgf" novalidate style="margin-top:12px"><label for="tgtok">${t('tgToken')}</label><input id="tgtok" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="1234567890:AAH…"><p class="err" id="tgErr"></p><div class="fa"><button class="btn pri">${t('tgConnect')}</button></div></form>`;
  let h=`<div class="panel"><h2>✈️ ${t('tgH')}</h2>`;
  if(!g)return h+`<p class="hint">…</p></div>`;
  if(g.bot){
    h+=`<p class="sub">${t('tgSub')}</p><p style="margin:10px 0 4px"><a href="https://t.me/${esc(g.bot)}" target="_blank" rel="noopener"><b>@${esc(g.bot)}</b></a></p>`;
    h+=g.linked?`<p class="hint">✅ ${t('tgLinked')}</p><div class="fa"><a class="btn sm" href="${esc(g.link)}" target="_blank" rel="noopener" data-tgl>${t('tgRelink')}</a></div>`
      :`<div class="fa"><a class="btn pri" href="${esc(g.link)}" target="_blank" rel="noopener" data-tgl>✈️ ${t('tgLink')}</a></div><p class="hint">${t('tgLinkHint')}</p>`;
    if(own)h+=`<h2 style="margin-top:22px">${t('tgTeam')}</h2><p class="sub">${g.staff_chat==='group'?t('tgGroupOn'):g.staff_chat==='private'?t('tgPrivate'):t('tgNoChat')}</p><p class="hint">${t('tgUsers')}: ${g.users??0}</p><details style="margin-top:12px"><summary class="hint" style="cursor:pointer">${t('tgChange')}</summary>${form}</details>`;
  }else if(own){
    h+=`<p class="sub">${t('tgSetupP')}</p><ol style="margin:10px 0 0 18px;padding:0;line-height:1.6"><li>${esc(t('tgS1')).replace('@BotFather','<a href="https://t.me/BotFather" target="_blank" rel="noopener"><b>@BotFather</b></a>')}</li><li>${t('tgS2')}</li><li>${t('tgS3')}</li></ol>${form}`;
  }else h+=`<p class="sub">${t('tgSoon')}</p>`;
  return h+`</div>`};
function bindTg(){
  $('[data-tgl]')?.addEventListener('click',()=>{setTimeout(()=>{P.tg=null;loadTg()},4000)});
  $('#tgf')?.addEventListener('submit',async e=>{e.preventDefault();const v=$('#tgtok').value.trim(),btn=e.target.querySelector('button'),er=$('#tgErr');
    if(!/^\d+:[\w-]{30,}$/.test(v)){er.textContent=t('tgBad');return}
    btn.disabled=true;er.textContent=t('tgWait');
    try{await rpc('sys_tg_connect',{p_token:TOK,p_bot_token:v});
      for(let i=0;i<12;i++){await new Promise(r=>setTimeout(r,1500));const g=await rpc('sys_tg_status',{p_token:TOK});if(g&&g.bot){P.tg=g;toast('✅ '+t('tgDone')+': @'+g.bot);render();return}}
      er.textContent=t('tgFail');btn.disabled=false;
    }catch(x){er.textContent=/bad token/.test(x.message)?t('tgBad'):'⚠ '+x.message;btn.disabled=false}});
}
after.me=()=>{if(!ONLINE||!TOK)return;if(P.tg===undefined){P.tg=null;loadTg();return}
  const g=P.tg;if(g&&g.bot&&!g.linked&&!$('#tgPromo')){$('#main .top')?.insertAdjacentHTML('afterend',`<div class="promo" id="tgPromo" style="margin:0 0 14px"><span>✈️ ${t('tgPromo')}</span> <a class="btn sm pri" href="${esc(g.link)}" target="_blank" rel="noopener" data-tgl>${t('tgOpen')}</a></div>`);bindTg()}};
after.settings=()=>{
  if(ONLINE&&TOK){if(P.tg===undefined){P.tg=null;loadTg()}bindTg()}
  const np=$('#np'),upd=()=>{const r=passRules(np.value);document.querySelectorAll('#rules li').forEach(li=>li.classList.toggle('ok',r[li.dataset.r]))};
  np.addEventListener('input',upd);
  $('#myPw').addEventListener('submit',e=>{e.preventDefault();if($('#cp').value!==ME.pass){$('#pwErr').textContent=t('badCur');return}if(!passOK(np.value)){$('#pwErr').textContent=t('badNew');return}ME.pass=np.value;saveDB();toast(t('saved'));e.target.reset();upd();$('#pwErr').textContent=''});
  if(isOwner()&&TOK&&!P.snaps){P.snaps=[];loadSnaps()}
  $('#myAv')?.addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;try{await setAvatar(ME,f);toast(t('saved'));render()}catch(x){toast('⚠ '+t('photo'))}});
  $('#myAvRm')?.addEventListener('click',()=>{ME.av=null;saveDB();render()});
  $('#profF')?.addEventListener('submit',e=>{e.preventDefault();const lg=fv('pf4').toLowerCase();
    if(!fv('pf1')){$('#pfErr').textContent=t('first');return}if(!okLogin(lg)){$('#pfErr').textContent=t('badLg');return}if(DB.users.some(u=>u!==ME&&u.login.toLowerCase()===lg)){$('#pfErr').textContent=t('loginTaken');return}
    ME.name=(fv('pf1')+' '+fv('pf2')).trim();ME.phone=fv('pf3');ME.login=lg;saveDB();toast(t('saved'));render()});
  $('#okf')?.addEventListener('submit',e=>{e.preventDefault();try{localStorage.setItem('zihn-owner-key',$('#okey').value.trim())}catch(x){}toast(t('saved'))});
  $('#skf')?.addEventListener('submit',e=>{e.preventDefault();try{localStorage.setItem('zihn-staff-key',$('#skey').value.trim())}catch(x){}syncLeads(true)});
  $('#imp')?.addEventListener('change',e=>{const f=e.target.files[0];if(!f)return;f.text().then(x=>{try{const d=JSON.parse(x);if(!d.users)throw 0;DB=d;saveDB();toast(t('saved'));render()}catch(err){toast('JSON ✗')}})});
};

/* ---------- кабинет студента и родителя ---------- */
const payCard=e=>{const pi=payInfo(e);return `<div class="pay"><div class="ph"><b>${esc(pi.c.name)} · ${esc(pi.g.name)}</b>${payBadge(pi)}</div>
  ${pi.state==='over'?`<div class="amt" style="color:${COL.coral}">${money(pi.amount)}</div><div class="dl">${t('overdueSince')} ${fdy(pi.date)}</div>`:pi.state==='ok'||pi.state==='soon'?`<div class="amt" style="color:${pi.state==='soon'?COL.amber:'var(--ink)'}">${money(pi.amount)}</div><div class="dl">${t('nextPay')} ${t('payUntil')} <b style="color:var(--ink)">${fdy(pi.date)}</b></div>`:`<div class="amt" style="color:${COL.mint}">${t('noDebt')}</div><div class="dl">${t('pay_'+pi.state)}</div>`}
  <div class="dots">${[...Array(pi.months)].map((_,i)=>`<i class="${i<pi.mp?'on':pi.state==='over'&&i===pi.mp?'due':''}"></i>`).join('')}</div><div class="dl" style="margin-top:6px;font-size:12px">${t('monthsPaid')}: ${Math.min(pi.mp,pi.months)} / ${pi.months} · ${monthPrice(e,0)<monthPrice(e,1)||pi.months===1&&monthPrice(e,0)<pi.c.price?t('firstMonth')+' '+money(monthPrice(e,0))+(pi.months>1?', '+t('nextMonths')+' '+money(monthPrice(e,1)):''):money(monthPrice(e,0))+' / '+t('perMonth')}</div></div>`};
function hwFor(sid){const gids=enrOf(sid).filter(e=>e.status!=='dropped').map(e=>e.groupId);return DB.hw.filter(h=>gids.includes(h.groupId)).sort((a,b)=>b.created.localeCompare(a.created)).map(h=>({h,sub:DB.subs.find(s=>s.hwId===h.id&&s.studentId===sid)}))}
VIEWS.me=()=>{
  const s=byId('students',ME.studentId);if(!s)return `<div class="empty">${t('none')}</div>`;
  const par=ME.role==='parent',at=attStats(s.id),es=enrOf(s.id),act=es.filter(e=>e.status==='active'),gs=act.map(e=>byId('groups',e.groupId)).filter(Boolean);
  const pis=es.map(payInfo),over=pis.filter(p=>p.state==='over'),next=pis.filter(p=>p.state==='soon'||p.state==='ok').sort((a,b)=>a.date.localeCompare(b.date))[0];
  const nx=[];for(let i=0;i<14&&nx.length<4;i++){const d=addD(TODAY,i),wd=pd(d).getDay();gs.forEach(g=>{if(g.days.includes(wd)&&d<=gEnd(g)&&nx.length<4)nx.push({d,g})})}
  const gr=DB.grades.filter(x=>x.studentId===s.id).map(x=>({d:x.date,l:(byId('groups',x.groupId)?.name||'')+' · '+t('hwPart')+' '+(x.hw??'—')+' + '+t('actPart').toLowerCase()+' '+(x.act??'—'),v:x.value})).sort((a,b)=>b.d.localeCompare(a.d)).slice(0,6);
  const hw=par?[]:hwFor(s.id).filter(x=>!x.sub).slice(0,4);
  const avg=avgGrade(s.id);
  const payK=over.length?kpi(t('myPay'),money(over.reduce((a,p)=>a+p.amount,0)),t('overdueSince')+' '+fd(over[0].date),COL.coral):next?kpi(t('myPay'),money(next.amount),t('payUntil')+' '+fd(next.date),next.state==='soon'?COL.amber:''):kpi(t('myPay'),t('noDebt'),'',COL.mint);
  const lessonsP=`<div class="panel"><h2>${t('nextLessons')}</h2><div style="margin-top:12px">${nx.map(x=>`<div class="ses" style="border-left-color:${courseOf(x.g).col}"><b>${WDF[lang][pd(x.d).getDay()]}, ${fd(x.d)} · ${esc(x.g.time)}</b>${esc(courseOf(x.g).name)} · ${esc(x.g.name)}<br><span>${t('room')} ${esc(x.g.room||'—')}</span></div>`).join('')||`<p class="sub">${t('none')}</p>`}</div></div>`;
  const gradesP=`<div class="panel"><h2>${t('recentGrades')}</h2><div style="margin-top:12px">${gr.map(x=>`<div style="display:flex;justify-content:space-between;gap:10px;padding:8px 0;border-bottom:1px solid var(--line)"><span>${fd(x.d)} · ${esc(x.l)}</span><b class="num" style="color:${gcol(x.v)}">${x.v}</b></div>`).join('')||`<p class="sub">${t('none')}</p>`}</div></div>`;
  const payP=`<div class="panel"><h2>${t('myPay')}</h2><div style="margin-top:12px">${es.map(payCard).join('')||`<p class="sub">${t('none')}</p>`}</div></div>`;
  const myCertsP=`<div class="panel"><h2>🎓 ${t('myCerts')}</h2><div style="margin-top:12px">${DB.certs.filter(c=>c.studentId===s.id).map(c=>`<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid var(--line)"><div><b>${esc(byId('courses',c.courseId)?.name||'—')}</b><br><span class="hint">${esc(c.no)} · ${fdy(c.date)}</span></div><button class="btn sm pri" data-act="certView" data-id="${c.id}">${t('print')}</button></div>`).join('')||`<p class="sub">${t('none')}</p>`}</div></div>`;
  const hwP=`<div class="panel"><h2>${t('hwToDo')}</h2><div style="margin-top:12px">${hw.map(x=>`<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid var(--line)"><div><b>${esc(x.h.title)}</b><br><span style="font-size:13px;color:${x.h.due<TODAY?COL.coral:'var(--mute)'}">${t('due')}: ${fd(x.h.due)}</span></div><button class="btn sm pri" data-submit="${x.h.id}">${t('submit')}</button></div>`).join('')||`<p class="sub">${t('none')}</p>`}</div></div>`;
  return `<div class="top"><div><h1>${par?t('childOf')+': '+esc(stuName(s)):t('hello')+', '+esc(s.first)} ${idTag(s)}</h1><p>${act.map(e=>{const g=byId('groups',e.groupId);return esc(courseOf(g).name+' · '+(g?.name||''))}).join(' · ')||'—'}${par?' · '+t('readOnly'):''}</p></div></div>
  <div class="cards">${kpi(t('myAtt'),pc(at.pct),'',at.pct>=85?COL.mint:COL.amber)}${kpi(t('myAbs'),at.a+at.e,'',at.a>3?COL.coral:'')}${kpi(t('myAvg'),avgTxt(avg),'',avg==null?'':gcol(avg))}${payK}</div>
  <div class="g3">${par?payP+lessonsP+gradesP:lessonsP+hwP+payP}</div>${par?'':`<div class="g2" style="margin-top:14px">${gradesP}${myCertsP}</div>`}${par&&DB.certs.some(c=>c.studentId===s.id)?`<div class="g2" style="margin-top:14px">${myCertsP}</div>`:''}`;
};
VIEWS.mygrades=()=>{
  const sid=ME.studentId;
  return head('mygrades',t('scoreRule'))+(enrOf(sid).map(e=>{const g=byId('groups',e.groupId);if(!g)return '';const at=attStats(sid,g.id),av=avgGrade(sid,g.id);
    const rows=sessions(g).filter(d=>d>=e.date&&(!e.endDate||d<=e.endDate)).reverse().map(d=>{const v=DB.att[g.id+'|'+d+'|'+sid],here=v==='p'||v==='l',gr=DB.grades.find(x=>x.studentId===sid&&x.groupId===g.id&&x.date===d),hw=hwForLesson(g,d);
      return `<tr>${td(t('date'),WD[lang][pd(d).getDay()]+', '+fd(d))}${td(t('mark'),v?(here?`<span class="bd ok">✓ ${t('present')}</span>`:`<span class="bd out">✕ ${t('absent')}</span>`):'—')}${td(t('hwPart')+' / 50',gr?.hw??'—',1)}${td(t('actPart')+' / 50',gr?.act??'—',1)}${td(t('total')+' / 100',gr?`<b style="color:${gcol(gr.value)}">${gr.value}</b>`:'—',1)}</tr>`});
    return `<div class="panel" style="margin-bottom:14px"><div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px;align-items:center"><h2>${esc(courseOf(g).name)} · ${esc(g.name)}</h2>${badge(e.status)}</div>
    ${(()=>{const f=finalParts(sid,g.id),W=weights();return `<div class="wbar" style="margin-top:12px">${WK.map(k=>`<div style="flex:1" class="wseg w_${k}"><b>${f[k]==null?'—':f[k]+'%'}</b><span>${wLabel(k)} · ${W[k]}%</span></div>`).join('')}</div><p class="hint">🎓 ${L2('Итоговая оценка курса','Баҳои ниҳоии курс')}: <b style="font-size:16px;color:${f.final==null?'var(--mute)':gcol(f.final)}">${f.final==null?L2('появится после оценки за итоговый проект','баъди баҳо барои лоиҳаи ниҳоӣ пайдо мешавад'):f.final+' / 100'}</b></p>`})()}
    <div class="cards" style="margin:14px 0">${kpi(t('avgGrade'),avgTxt(av),'',av==null?'':gcol(av))}${kpi(t('attendance'),pc(at.pct))}${kpi(t('absences'),at.a+at.e,'',at.a>3?COL.coral:'')}</div>
    ${tbl([t('date'),t('mark'),{l:t('hwPart')+' / 50',r:1},{l:t('actPart')+' / 50',r:1},{l:t('total')+' / 100',r:1}],rows)}</div>`}).join('')||`<div class="empty">${t('none')}</div>`);
};
VIEWS.myhw=()=>{
  const sid=ME.studentId;
  const rows=hwFor(sid).map(({h,sub})=>{const st=sub?`<span class="bd ok">${t('hwDone')}</span>`:h.due<TODAY?`<span class="bd out">${t('hwLate')}</span>`:`<span class="bd warn">${t('hwOpen')}</span>`;
    return `<tr>${td(t('title'),`<b>${esc(h.title)}</b><br><span style="color:var(--mute);font-size:13px">${esc(h.desc)}</span>`)}${td(t('group'),esc(byId('groups',h.groupId)?.name))}${td(t('due'),fd(h.due))}${td(t('status'),st)}${td('',sub?`<button class="btn sm" data-mysub="${sub.id}">${t('open')}</button>`:`<button class="btn sm pri" data-submit="${h.id}">${t('submit')}</button>`,1)}</tr>`});
  return head('myhw','',`<a class="btn pri" href="/hw/">🎮 ${L2('Квесты по урокам','Квестҳои дарсӣ')}</a>`)+tbl([t('title'),t('group'),t('due'),t('status'),''],rows);
};

/* ================= МОДАЛКИ И ФОРМЫ ================= */
const modal=h=>{$('#ovB').innerHTML=h;$('#ov').classList.add('on');setTimeout(()=>$('#ovB').querySelector('input:not([readonly]),select,textarea,button')?.focus(),40)};
const closeM=()=>$('#ov').classList.remove('on');
const fv=id=>$('#'+id)?.value.trim()??'';
/* onSave: false — не закрывать; функция — выполнить после сохранения (например, показать доступы) */
function form(title,fields,onSave){
  modal(`<h2>${title}</h2><form id="mf">${fields}<p class="err" id="mfErr"></p><div class="fa"><button class="btn pri">${t('save')}</button><button type="button" class="btn" data-close>${t('cancel')}</button></div></form>`);
  $('#mf').addEventListener('submit',e=>{e.preventDefault();const r=onSave();if(r===false)return;saveDB();closeM();toast(t('saved'));render();if(typeof r==='function')r()});
}
const inp=(id,l,type='text',v='',req=true,more='')=>`<div><label for="${id}">${l}</label><input id="${id}" type="${type}" value="${esc(v)}" ${req?'required':''} ${more}></div>`;
const sel=(id,l,o)=>`<div><label for="${id}">${l}</label><select id="${id}">${o}</select></div>`;
const nextLesson=g=>{for(let i=0;i<14;i++){const d=addD(TODAY,i);if(g.days.includes(pd(d).getDay()))return d}return TODAY};
const groupOpts=cur=>DB.groups.filter(g=>gEnd(g)>=TODAY||g.id===cur).map(g=>`<option value="${g.id}" ${g.id===cur?'selected':''}>${esc(g.name)} · ${esc(courseOf(g).name)}</option>`).join('');
function confirmDel(fn){modal(`<h2>${t('confirmDel')}</h2><p class="sub">${t('confirmDelHint')}</p><div class="fa"><button class="btn pri" id="cy">${t('yes')}</button><button class="btn" data-close>${t('cancel')}</button></div>`);$('#cy').addEventListener('click',()=>{fn();saveDB();closeM();toast(t('deleted'));render()})}

/* текст доступа: таджикский + русский */
function credText(u){
  const st=u.role==='parent'?byId('students',u.studentId):null;
  const one=L=>{const tt=k=>T[L][k];return `${tt('msgHi')}, ${u.name}!\n${tt('msgReg')}\n${tt('msgRole')}: ${tt('r_'+u.role)}${st?'\n'+tt('msgChild')+': '+stuName(st):''}\n\n${tt('msgLink')}: ${SYS_URL}\n${tt('login2')}: ${u.login}\n${tt('pass2')}: ${u.pass}\n\n${tt('msgChange')}`};
  return one('tj')+'\n\n— — —\n\n'+one('ru');
}
function credCard(u){
  const d=phoneDigits(u.phone),txt=credText(u);
  return `<div class="cred"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><b style="font-size:16px">${esc(u.name)}</b><span class="bd">${t('r_'+u.role)}</span></div>
  <div class="row"><div>${t('login2')}<b>${esc(u.login)}</b></div><div>${t('pass2')}<b>${esc(u.pass)}</b></div><div>${t('phone')}<b style="font-size:15px">${esc(u.phone||'—')}</b></div></div>
  <div class="acts">${d?`<a class="btn sm wa" href="https://wa.me/${d}?text=${encodeURIComponent(txt)}" target="_blank" rel="noopener">${t('sendWa')}</a><a class="btn sm" href="sms:+${d}?body=${encodeURIComponent(txt)}">${t('sendSms')}</a>`:''}<button type="button" class="btn sm" data-copy="${u.id}">${t('copy')}</button></div>${d?'':`<p class="hint">${t('noPhone')}</p>`}</div>`;
}
const showCreds=users=>modal(`<h2>${t('credTitle')}</h2><p class="sub">${t('credSub')}</p>${users.filter(Boolean).map(credCard).join('')}<div class="fa"><button class="btn pri" data-close>${t('close')}</button></div>`);
/* цены записи с учётом скидки (розыгрыш, отличник…) */
function discPrices(c,d){const price=+c.price||0,first=+(c.firstPrice||c.price)||0,pct=Math.max(0,Math.min(100,+d?.pct||0));
  if(!pct)return {p0:first,p:price};const off=Math.round(price*(100-pct)/100);
  return {p0:Math.min(first,off),p:d.scope==='first'?price:off}}
function withPrices(e,d){const c=courseOf(byId('groups',e.groupId));const pr=discPrices(c,d);e.p0=pr.p0;e.p=pr.p;
  if(d&&+d.pct>0)e.disc={pct:Math.min(100,+d.pct),why:d.why||'other',scope:d.scope||'all',note:d.note||''};else delete e.disc;return e}
function discBlock(cur){const d=cur||{};return `<div class="sec" style="margin-top:16px"><h3>${t('discH')}</h3><div class="f2">
  ${inp('d1',t('discPct'),'number',d.pct||'',false,'min="0" max="100" step="1" placeholder="0" inputmode="numeric"')}
  ${sel('d2',t('discWhy'),['raffle','top','other'].map(x=>`<option value="${x}" ${d.why===x?'selected':''}>${t('dw_'+x)}</option>`).join(''))}
  ${sel('d3',t('discScope'),['all','first'].map(x=>`<option value="${x}" ${d.scope===x?'selected':''}>${t('ds_'+x)}</option>`).join(''))}
  ${inp('d4',t('discNote'),'text',d.note||'',false)}</div><div id="dcalc" class="dcalc"></div></div>`}
const discVal=()=>({pct:+fv('d1')||0,why:fv('d2'),scope:fv('d3'),note:fv('d4')});
function bindDisc(gsel,fixedGroup){const box=$('#dcalc');if(!box)return;
  const upd=()=>{const gid=fixedGroup||+($('#'+gsel)?.value||0),g=byId('groups',gid);if(!g){box.innerHTML=`<span class="hint">${t('dcPick')}</span>`;return}
    const c=courseOf(g),d=discVal(),pr=discPrices(c,d),base=discPrices(c,null),m=c.months||1,tot=pr.p0+pr.p*(m-1),tot0=base.p0+base.p*(m-1);
    const row=(l,v,b)=>`<div class="dr"><span>${l}</span><b${b?' class="big"':''}>${v}</b></div>`;
    box.innerHTML=row(t('dcBase'),money(c.price)+' / '+t('dcMon')+(base.p0!==c.price?' · '+t('dcFirst')+' '+money(base.p0):''))
      +(d.pct>0?row(t('dcFirst')+' — '+t('dcPay'),money(pr.p0))+(m>1?row(t('dcNext'),money(pr.p)+' / '+t('dcMon')):''):'')
      +row(t('dcTotal')+' ('+m+' '+t('dcMon')+')',(d.pct>0&&tot!==tot0?`<s>${money(tot0)}</s> `:'')+money(tot),1)
      +(d.pct>0&&tot0>tot?row(t('dcSave'),money(tot0-tot)):'')
      +(d.pct>0&&base.p0<c.price?`<p class="hint" style="margin:6px 0 0">${t('dcNoStack')}</p>`:'')};
  ['d1','d2','d3'].forEach(i=>$('#'+i)?.addEventListener('input',upd));if(gsel)$('#'+gsel)?.addEventListener('change',upd);upd()}
function newUserFor(name,role,phone,extra){const [f,...l]=String(name).trim().split(/\s+/);const u={id:nid(),login:makeLogin(f,l.join(' '),DB.users),pass:makePass(),role,name:String(name).trim(),phone,...extra};DB.users.push(u);return u}

/* файлы: ссылки и превью из IndexedDB */
async function hydrateFiles(root){
  for(const el of root.querySelectorAll('[data-fkey]')){
    try{const blob=await IDB.get(el.dataset.fkey);if(!blob)continue;const url=URL.createObjectURL(blob);
      if(el.tagName==='IMG')el.src=url;else{el.href=url;el.setAttribute('download',el.dataset.fname||'file')}}catch(e){}
  }
}
const fileTiles=files=>files&&files.length?`<div class="files">${files.map(f=>f.url?`<div class="fi">${/^image\//.test(f.type)?`<img src="${esc(f.url)}" alt="${esc(f.name)}" loading="lazy">`:`<div class="ext">${esc((f.name.split('.').pop()||'').toUpperCase().slice(0,4))}</div>`}<b title="${esc(f.name)}">${esc(f.name)}</b><span>${fsize(f.size)}</span> · <a href="${esc(f.url)}" target="_blank" rel="noopener" download="${esc(f.name)}">${t('open')}</a></div>`:`<div class="fi">${/^image\//.test(f.type)?`<img data-fkey="${esc(f.key)}" alt="${esc(f.name)}">`:`<div class="ext">${esc((f.name.split('.').pop()||'').toUpperCase().slice(0,4))}</div>`}<b title="${esc(f.name)}">${esc(f.name)}</b><span>${fsize(f.size)}</span> · <a data-fkey="${esc(f.key)}" data-fname="${esc(f.name)}" href="#" target="_blank" rel="noopener">${t('open')}</a></div>`).join('')}</div>`:'';

const ACT={
 newStudent(btn,pre={}){
  const s=btn?.dataset?.id?byId('students',+btn.dataset.id):null,pu=s?byId('users',s.parentUserId):null;
  const ph={};let resv=null;if(TOK&&!s)rpc('sys_next_code',{p_token:TOK}).then(v=>{resv=v}).catch(()=>{});
  form((s?t('edit')+': '+esc(stuName(s)):'+ '+t('addStudent')),`<div class="f2">${inp('f1',t('first'),'text',s?.first||pre.first||'')}${inp('f2',t('last'),'text',s?.last||pre.last||'')}${inp('f7',t('patr'),'text',s?.patr||'',false,'placeholder="Рустамович"')}${inp('f3',t('phone'),'tel',s?.phone||pre.phone||'',true,'placeholder="+992"')}
   ${sel('f5',t('source'),opts(SRC,s?.source||pre.source||'insta',x=>t('src_'+x)))}${s?'':sel('f6',t('group'),groupOpts(pre.groupId))}</div>${s?'':discBlock()}
   <div class="sec" style="margin-top:16px"><h3>${t('photoOpt')}</h3>${photoField('fph',s?byId('users',s.userId):null)}</div>
   <div class="sec" style="margin-top:16px"><h3>${t('parent')}</h3><div class="f2">${inp('f8',t('parentName'),'text',pu?.name||'',false)}${inp('f4',t('parentPhone'),'tel',s?.parentPhone||'',false,'placeholder="+992"')}</div><p class="hint">${t('parentAuto')}</p></div>`,()=>{
    const data={first:fv('f1'),last:fv('f2'),patr:fv('f7'),phone:fv('f3'),parentPhone:fv('f4'),source:fv('f5')},pname=fv('f8');
    if(s){Object.assign(s,data);const su=byId('users',s.userId);if(su){su.name=s.first+' '+s.last;su.phone=s.phone}if(ph.file&&su)setAvatar(su,ph.file).then(render);
      let p=byId('users',s.parentUserId);
      if(pname&&!p){p=newUserFor(pname,'parent',s.parentPhone,{studentId:s.id,...(s.code?{login:s.code+'P'}:{})});s.parentUserId=p.id;return ()=>showCreds([p])}
      if(p){if(pname)p.name=pname;p.phone=s.parentPhone}return}
    let code=resv?fmtCode(resv):nextCode(DB);if(DB.students.some(x=>x.code===code))code=nextCode(DB);
    const st={id:nid(),...data,created:TODAY,code,branchId:byId('groups',+fv('f6'))?.branchId??newBr()};DB.students.push(st);
    const su=newUserFor(st.first+' '+st.last,'student',st.phone,{studentId:st.id,login:st.code});st.userId=su.id;
    let p=null;if(pname){p=newUserFor(pname,'parent',st.parentPhone,{studentId:st.id,login:st.code+'P'});st.parentUserId=p.id}
    if(+fv('f6'))DB.enr.push(withPrices({id:nid(),studentId:st.id,groupId:+fv('f6'),date:TODAY,status:'active'},discVal()));
    if(pre.leadId){const l=byId('leads',pre.leadId);if(l)l.status='enrolled'}
    if(ph.file)setAvatar(su,ph.file).then(render);
    return ()=>showCreds([su,p]);
  });
  bindPhoto('fph',ph);if(!s)bindDisc('f6');
  const el=$('#f8');el.dataset.auto=pu?'0':'1';
  const auto=()=>{const f=fatherFrom(fv('f7'));if(f&&el.dataset.auto==='1')el.value=f+' '+maleLast(fv('f2'))};
  $('#f7').addEventListener('input',auto);$('#f2').addEventListener('input',auto);el.addEventListener('input',()=>{el.dataset.auto='0'});
 },
 stuCard(id){
  const s=byId('students',id);if(!s)return;const u=byId('users',s.userId),pu=byId('users',s.parentUserId),es=enrOf(id),pays=DB.pays.filter(p=>p.studentId===id).sort((a,b)=>b.date.localeCompare(a.date)),at=attStats(id),bal=stuBalance(id);
  modal(`<div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;padding-right:44px"><h2 style="display:flex;align-items:center;gap:12px">${ava(u,'md')}<span>${esc(stuName(s))} ${idTag(s)}</span></h2><span class="rowacts"><button class="btn sm" data-act="newStudent" data-id="${id}">✎ ${t('edit')}</button>${isDir()?`<button class="btn sm dan" data-del="students:${id}">${t('del')}</button>`:''}</span></div>
  <p style="color:var(--mute);margin:0">${s.patr?esc(s.patr)+' · ':''}<span class="num">${esc(s.phone)}</span> · ${t('src_'+s.source)}</p>
  <div class="cards" style="margin:16px 0 0">${kpi(t('attendance'),pc(at.pct))}${kpi(t('absences'),at.a)}${kpi(t('avgGrade'),avgTxt(avgGrade(id)))}${kpi(t('balance'),money(bal),'',bal<0?COL.amber:COL.mint)}</div>
  <div class="sec"><h3>${t('enrollments')}</h3>${es.map(e=>{const g=byId('groups',e.groupId);if(!g)return '';const pi=payInfo(e);return `<div class="lc" style="display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;align-items:center"><div><b>${esc(g.name)} · ${esc(courseOf(g).name)}</b><span class="meta" style="margin:0">${fd(e.date)}${e.endDate?' – '+fd(e.endDate):''}${e.status==='dropped'?' · '+t('st_'+dropStage(e))+(e.reason?' · '+t('why_'+e.reason):''):''} · ${money(enrPaid(e))} / ${money(enrDue(e))}${pi.date&&pi.state!=='closed'?' · '+(pi.state==='over'?t('overdueSince'):t('payUntil'))+' '+fd(pi.date):''}</span></div><div style="display:flex;gap:6px;flex-wrap:wrap">${badge(e.status)}${payBadge(pi)}${e.disc?`<span class="bd disc" title="${esc(t('ds_'+e.disc.scope)+(e.disc.note?' · '+e.disc.note:''))}">−${e.disc.pct}% · ${t('dw_'+e.disc.why)}</span>`:''}${e.status==='active'?`<button class="btn sm" data-act="enrDisc" data-id="${e.id}">${t('discEdit')}</button><button class="btn sm" data-ef="${e.id}">${t('markFin')}</button><button class="btn sm dan" data-ed="${e.id}">${t('markDrop')}</button>`:`<button class="btn sm" data-er="${e.id}">${t('restore')}</button>`}${isDir()?`<button class="btn sm dan" data-del="enr:${e.id}" aria-label="${t('del')}">×</button>`:''}</div></div>`}).join('')}
  <button class="btn sm" data-act="enrollMore" data-id="${id}">+ ${t('enroll')}</button></div>
  <div class="sec"><h3>${t('payments')}</h3>${pays.map(p=>`<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:6px 0;border-bottom:1px solid var(--line);font-size:14px"><span>${fd(p.date)} · ${esc(byId('groups',p.groupId)?.name||'')} · ${t('m_'+p.method)}</span><span style="display:flex;gap:8px;align-items:center"><b class="num">${money(p.amount)}</b>${isDir()?editBtns(`data-act="newPay" data-pid="${p.id}"`,`data-del="pays:${p.id}"`):''}</span></div>`).join('')||`<p class="sub">${t('none')}</p>`}<button class="btn sm pri" style="margin-top:10px" data-act="newPay" data-id="${id}">+ ${t('addPay')}</button></div>
  <div class="sec"><h3>${t('n_certs')}</h3>${DB.certs.filter(c=>c.studentId===id).map(c=>`<div class="lc" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><div><b>${esc(byId('courses',c.courseId)?.name||'—')}</b><span class="meta" style="margin:0">${esc(c.no)} · ${fdy(c.date)} · ${c.score}/100</span></div><button class="btn sm pri" data-act="certView" data-id="${c.id}">${t('print')}</button></div>`).join('')||`<p class="sub">${t('none')}</p>`}</div>
  <div class="sec"><h3>${t('write')}</h3><div class="fa" style="margin:0">${(()=>{const e=es.find(x=>x.status==='active'),g=e&&byId('groups',e.groupId),pi=e&&payInfo(e);return (pi&&pi.amount?msgBtn('pay',id,{course:courseOf(g).name,sum:money(pi.amount),date:fdy(pi.date)},'✉ '+t('m_pay')):'')+(g?msgBtn('lesson',id,{course:courseOf(g).name,date:WDF[lang][pd(nextLesson(g)).getDay()]+', '+fdy(nextLesson(g)),time:g.time},'✉ '+t('m_lesson')):'')})()||`<p class="sub">${t('noPhone')}</p>`}</div></div>
  <div class="sec"><h3>${t('access')}</h3>${[u,pu].filter(Boolean).map(x=>`<div class="lc" style="display:flex;flex-wrap:wrap;gap:8px 20px;align-items:center;justify-content:space-between"><div><b>${esc(x.name)}</b><span class="meta" style="margin:0">${t('r_'+x.role)} · ${t('login2')}: <span class="num" style="color:var(--ink)">${esc(x.login)}</span>${x.phone?' · '+esc(x.phone):''}</span></div><span class="rowacts"><button class="btn sm wa" data-cred="${x.id}">${t('sendAccess')}</button><button class="btn sm" data-pw="${x.id}">${t('resetPass')}</button></span></div>`).join('')}${pu?'':`<p class="hint">${t('parentAuto')}</p>`}</div>`);
 },
 enrollMore(btn){const id=+btn.dataset.id;form(t('enroll'),sel('f1',t('group'),groupOpts())+discBlock(),()=>{if(!+fv('f1'))return false;DB.enr.push(withPrices({id:nid(),studentId:id,groupId:+fv('f1'),date:TODAY,status:'active'},discVal()));return ()=>ACT.stuCard(id)});bindDisc('f1')},
 enrDisc(btn){const e=byId('enr',+btn.dataset.id);if(!e)return;const g=byId('groups',e.groupId);form(t('discH')+': '+esc(g?.name||'')+' · '+esc(courseOf(g).name),discBlock(e.disc),()=>{withPrices(e,discVal());return ()=>{toast(t('discChanged'));ACT.stuCard(e.studentId)}});bindDisc(null,e.groupId)},
 newPay(btn){
  const ed=btn?.dataset?.pid?byId('pays',+btn.dataset.pid):null,sid=ed?ed.studentId:btn?.dataset?.id?+btn.dataset.id:null,fromCard=!!btn?.closest?.('.mdl');
  const so=DB.students.slice().sort((a,b)=>a.last.localeCompare(b.last)).map(s=>`<option value="${s.id}" ${s.id===sid?'selected':''}>${esc(stuName(s))}</option>`).join('');
  form((ed?t('edit'):'+ '+t('addPay')),`<div class="f2">${sel('p1',t('student'),so)}${sel('p2',t('group'),'')}${inp('p3',t('sum'),'number',ed?.amount||'',true,'min="1" step="1"')}${inp('p4',t('date'),'date',ed?.date||TODAY)}${sel('p5',t('method'),opts(METH,ed?.method||'cash',x=>t('m_'+x)))}${inp('p6',t('note'),'text',ed?.note||'',false)}</div><p class="hint" id="pHint"></p>`,()=>{
    const p={studentId:+fv('p1'),groupId:+fv('p2'),amount:+fv('p3'),date:fv('p4'),method:fv('p5'),note:fv('p6')};if(!p.amount||!p.groupId){$('#mfErr').textContent=t('sum')+' / '+t('group');return false}
    if(ed)Object.assign(ed,p);else DB.pays.push({id:nid(),...p});
    if(sid&&fromCard)return ()=>ACT.stuCard(sid);
  });
  const fill=()=>{const s=+$('#p1').value,es=enrOf(s);$('#p2').innerHTML=es.map(e=>{const g=byId('groups',e.groupId);return g?`<option value="${g.id}">${esc(g.name)} · ${esc(courseOf(g).name)}</option>`:''}).join('');
    const e=(ed&&es.find(x=>x.groupId===ed.groupId))||es.find(x=>x.status==='active')||es[0];
    if(e){$('#p2').value=e.groupId;if(!ed){const pi=payInfo(e);$('#p3').value=pi.amount||courseOf(byId('groups',e.groupId)).price;$('#pHint').textContent=pi.date?t('pay_'+pi.state)+' · '+(pi.state==='over'?t('overdueSince'):t('payUntil'))+' '+fdy(pi.date):''}}};
  $('#p1').addEventListener('change',fill);fill();
 },
 newInc(btn){const ed=btn?.dataset?.id?(DB.incs||[]).find(x=>x.id===+btn.dataset.id):null;if(!DB.incs)DB.incs=[];form((ed?t('edit'):'+ '+t('addInc')),`<div class="f2">${sel('n1',t('incCat'),opts(INC_CATS,ed?.cat||'agency',x=>t('i_'+x)))}${inp('n2',t('sum'),'number',ed?.amount||'',true,'min="1" step="1"')}${inp('n3',t('date'),'date',ed?.date||TODAY)}</div>${inp('n5',t('note'),'text',ed?.note||'',false)}${brField('nb',ed?.branchId)}`,()=>{const x={cat:fv('n1'),amount:+fv('n2'),date:fv('n3'),note:fv('n5'),branchId:brVal('nb',ed?.branchId)};if(ed)Object.assign(ed,x);else DB.incs.push({id:nid(),...x})})},
 newExp(btn){const ed=btn?.dataset?.id?byId('exps',+btn.dataset.id):null;
  const pf=ed?.paidFrom??'cash',sp=ed?ed.spentBy:(spenders().some(u=>u.id===ME.id)?ME.id:null);
  form((ed?t('edit'):'+ '+t('addExp')),`<div class="f2">${sel('x6',t('dir'),opts(EXP_DIRS,ed?expDir(ed):'offline',x=>t('d_'+x)))}${sel('x1',t('category'),opts(EXP_CATS,ed?.cat||'print',x=>t('c_'+x)))}${inp('x2',t('sum'),'number',ed?.amount||'',true,'min="1" step="1" inputmode="numeric"')}${inp('x3',t('date'),'date',ed?.date||TODAY)}</div>${inp('x5',t('whatFor'),'text',ed?.note||'',true,'placeholder="Баннер 60×160, бумага А4…"')}
  <div class="f2">${sel('x7',t('spentBy'),`<option value="">—</option>`+spenders().map(u=>`<option value="${u.id}" ${u.id===sp?'selected':''}>${esc(u.name)}</option>`).join(''))}${isOwner()?sel('x8',t('paidFrom'),`<option value="cash" ${pf==='cash'?'selected':''}>${t('pf_cash')}</option>`+leaders().map(u=>`<option value="${u.id}" ${String(pf)===String(u.id)?'selected':''}>${t('pf_own')}${esc(u.name)}</option>`).join('')+`<option value="held" ${pf==='held'?'selected':''}>${t('pf_held')}</option>`):''}
  ${sel('x4',t('course'),`<option value="">—</option>`+DB.courses.map(c=>`<option value="${c.id}" ${c.id===ed?.courseId?'selected':''}>${esc(c.name)}</option>`).join(''))}</div>${brField('xb',ed?.branchId)}${isOwner()?`<p class="hint">${t('expHint')}</p>`:''}`,()=>{
    const x={dir:fv('x6'),cat:fv('x1'),amount:+fv('x2'),date:fv('x3'),courseId:fv('x4')?+fv('x4'):null,note:fv('x5'),spentBy:fv('x7')?+fv('x7'):null,branchId:brVal('xb',ed?.branchId)};
    if(isOwner()){const v=fv('x8');x.paidFrom=v==='cash'||v==='held'?v:+v}
    if(ed)Object.assign(ed,x);else DB.exps.push({id:nid(),...x})})},
 newContrib(btn){if(!isOwner())return;if(!DB.contribs)DB.contribs=[];const ed=btn?.dataset?.id?DB.contribs.find(x=>x.id===+btn.dataset.id):null;
  const by=ed?(ed.by??'other'):(leaders().some(u=>u.id===ME.id)?ME.id:'other'),to=ed?.to??'cash';
  form((ed?t('edit'):'+ '+t('addContrib')),`<div class="f2">${sel('cb1',t('cBy'),leaders().map(u=>`<option value="${u.id}" ${String(by)===String(u.id)?'selected':''}>${esc(u.name)}</option>`).join('')+`<option value="other" ${by==='other'?'selected':''}>${t('cByOther')}</option>`)}${inp('cb5',t('cByName'),'text',ed?.byName||'',false)}${inp('cb2',t('sum'),'number',ed?.amount||'',true,'min="1" step="1" inputmode="numeric"')}${inp('cb3',t('date'),'date',ed?.date||TODAY)}${sel('cb4',t('cTo'),`<option value="cash" ${to==='cash'?'selected':''}>${t('cTo_cash')}</option>`+spenders().map(u=>`<option value="${u.id}" ${String(to)===String(u.id)?'selected':''}>${t('cTo_user')}${esc(u.name)}</option>`).join(''))}${inp('cb6',t('note'),'text',ed?.note||'',false)}</div><p class="hint">${t('contribHint')}</p>`,()=>{
    const b=fv('cb1');if(b==='other'&&!fv('cb5').trim()){$('#mfErr').textContent=t('cByName');return false}
    const x={by:b==='other'?null:+b,byName:b==='other'?fv('cb5').trim():'',amount:+fv('cb2'),date:fv('cb3'),to:fv('cb4')==='cash'?'cash':+fv('cb4'),note:fv('cb6')};
    if(ed)Object.assign(ed,x);else DB.contribs.push({id:nid(),...x})});
  const tg=()=>{const w=$('#cb5').closest('div');w.hidden=$('#cb1').value!=='other'};$('#cb1').addEventListener('change',tg);tg()},
 dayOps(btn){const day=btn.dataset.day;if(!day)return;if(day.length===7){P.per=day;render();return}
  const ps=DB.pays.filter(p=>p.date===day),is=(DB.incs||[]).filter(x=>x.date===day),xs=DB.exps.filter(e=>e.date===day),cs=(DB.contribs||[]).filter(c=>c.date===day);
  const row=(ic,col,main,sub,sum,acts)=>`<div class="dop"><span class="dic" style="color:${col}">${ic}</span><span class="dn"><b>${main}</b><small>${sub}</small></span><b class="num" style="color:${col};white-space:nowrap">${sum}</b>${acts}</div>`;
  const blk=(h,items)=>items.length?`<h3 style="margin:16px 0 8px">${h}</h3>${items.join('')}`:'';
  modal(`<h2>${t('dayOpsH')} · ${fd(day)}</h2><p class="sub">${t('editHint')}</p>`
   +blk(t('payList'),ps.map(p=>row('₸',COL.mint,esc(stuName(byId('students',p.studentId))),esc(byId('groups',p.groupId)?.name||'')+' · '+t('m_'+p.method),'+'+money(p.amount),isDir()?editBtns(`data-act="newPay" data-pid="${p.id}"`,`data-del="pays:${p.id}"`):'')))
   +blk(t('incList'),is.map(x=>row('+',COL.mint,t('i_'+x.cat),esc(x.note||''),'+'+money(x.amount),editBtns(`data-act="newInc" data-id="${x.id}"`,`data-del="incs:${x.id}"`))))
   +blk(t('expList'),xs.map(e=>row('−',COL.coral,esc(e.note||t('c_'+e.cat)),t('d_'+expDir(e))+' · '+t('c_'+e.cat)+(e.spentBy?' · '+esc(uName(e.spentBy)):''),'−'+money(e.amount),editBtns(`data-act="newExp" data-id="${e.id}"`,`data-del="exps:${e.id}"`))))
   +blk(t('contribList'),(isOwner()?cs:[]).map(c=>row('↗',COL.lime,esc(c.by?uName(c.by):c.byName),c.to==='cash'?t('cTo_cash'):t('cTo_user')+esc(uName(c.to)),money(c.amount),editBtns(`data-act="newContrib" data-id="${c.id}"`,`data-del="contribs:${c.id}"`))))
   +(ps.length+is.length+xs.length+(isOwner()?cs.length:0)?'':`<p class="sub">${t('none')}</p>`)
   +`<div class="fa"><button class="btn" data-close>${t('close')}</button></div>`)},
 partnerSet(){const st=DB.partner||{};form(t('ptSet'),`<div class="f2">${inp('pt1',t('ptPct'),'number',st.pct??'',true,'min="0" max="100" step="0.5" inputmode="decimal"')}${sel('pt2',t('ptBase'),`<option value="profit" ${st.base!=='revenue'?'selected':''}>${t('ptOfProfit')}</option><option value="revenue" ${st.base==='revenue'?'selected':''}>${t('ptOfRev')}</option>`)}</div>${inp('pt3',t('ptName'),'text',st.name||'',false)}`,()=>{DB.partner={pct:+fv('pt1'),base:fv('pt2'),name:fv('pt3').trim()}})},
 newCourse(btn){const ed=btn?.dataset?.id?byId('courses',+btn.dataset.id):null;form((ed?t('edit'):'+ '+t('addCourse')),`<div class="f2">${inp('k1',t('course'),'text',ed?.name||'')}${sel('k2',t('cat'),opts(['ai','it'],ed?.cat||'ai',x=>x.toUpperCase()))}${inp('k3',t('months'),'number',ed?.months||1,true,'min="1" max="24"')}${inp('k4',t('price'),'number',ed?.price??'',true,'min="0" step="1"')}${inp('k6',t('firstPrice'),'number',ed?.firstPrice??'',false,'min="0" step="1"')}${inp('k5',t('color'),'color',ed?.col||'#c8f53b')}${sel('k7',t('certTpl'),`<option value="">${t('certDef')}</option>`+DB.tpl.cert.map(x=>`<option value="${x.id}" ${x.id===ed?.certTpl?'selected':''}>${esc(x.name)}</option>`).join(''))}</div><p class="hint">${t('firstHint')}</p>`,()=>{const c={name:fv('k1'),cat:fv('k2'),months:+fv('k3'),price:+fv('k4'),firstPrice:fv('k6')?+fv('k6'):null,col:fv('k5'),certTpl:fv('k7')?+fv('k7'):null};if(ed)Object.assign(ed,c);else DB.courses.push({id:nid(),...c,site:{...blankSite(),nameTj:c.name}})})},
 newGroup(btn){
  const ed=btn?.dataset?.id?byId('groups',+btn.dataset.id):null,tch=DB.users.filter(u=>u.role==='teacher');
  form((ed?t('edit'):'+ '+t('newGroup')),`<label>${t('fromTpl')}</label><div class="chips" id="gtpl">${DB.tpl.sched.map(x=>`<button type="button" class="chip" data-gt="${x.id}">${esc(x.name)}</button>`).join('')}</div><div class="f2">${inp('g1',t('name'),'text',ed?.name||'',true,'placeholder="AI-03"')}${sel('g2',t('course'),DB.courses.map(c=>`<option value="${c.id}" ${c.id===ed?.courseId?'selected':''}>${esc(c.name)}</option>`).join(''))}${sel('g3',t('teacher'),tch.map(u=>`<option value="${u.id}" ${u.id===ed?.teacherId?'selected':''}>${esc(u.name)}</option>`).join(''))}${inp('g4',L2('Начало курса','Оғози курс'),'date',ed?.start||TODAY)}${inp('g7',L2('Окончание курса','Анҷоми курс'),'date',ed?gEnd(ed):addD(TODAY,(DB.courses[0]?.months||1)*30))}${inp('g5',t('time'),'time',ed?.time||'14:00')}${inp('g6',t('room'),'text',ed?.room||'101',false)}</div><p class="hint" id="gdur"></p><label>${t('days')}</label><div class="chips" id="gdays">${[1,2,3,4,5,6,0].map(d=>`<button type="button" class="chip ${ed?.days.includes(d)?'on':''}" data-gd="${d}">${WD[lang][d]}</button>`).join('')}</div>${brField('gb',ed?.branchId)}`,()=>{
    const days=[...document.querySelectorAll('#gdays .chip.on')].map(b=>+b.dataset.gd);if(!days.length){$('#mfErr').textContent=t('days');return false}
    if(fv('g7')&&fv('g7')<=fv('g4')){$('#mfErr').textContent=L2('Окончание должно быть позже начала','Анҷом бояд баъд аз оғоз бошад');return false}
    const g={name:fv('g1'),courseId:+fv('g2'),teacherId:+fv('g3'),start:fv('g4'),end:fv('g7')||null,time:fv('g5'),room:fv('g6'),days,branchId:brVal('gb',ed?.branchId)};if(ed)Object.assign(ed,g);else DB.groups.push({id:nid(),...g});
  });
  /* окончание считается само по длительности курса, пока его не поменяли руками; ниже — сколько недель и уроков */
  let endTouched=!!ed?.end;const autoEnd=()=>{if(endTouched)return;const c=byId('courses',+fv('g2'));if(c&&fv('g4'))$('#g7').value=addD(fv('g4'),c.months*30)};
  const dur=()=>{const a=fv('g4'),b=fv('g7'),dd=[...document.querySelectorAll('#gdays .chip.on')].map(x=>+x.dataset.gd);if(!a||!b||b<=a){$('#gdur').textContent='';return}let n=0;for(let d=a;d<=b;d=addD(d,1))if(dd.includes(pd(d).getDay()))n++;
    $('#gdur').textContent=L2(`Учёба: ${fdy(a)} — ${fdy(b)} · ${Math.round(diffD(a,b)/7)} нед.`+(dd.length?` · ${n} уроков`:''),`Таҳсил: ${fdy(a)} — ${fdy(b)} · ${Math.round(diffD(a,b)/7)} ҳафта`+(dd.length?` · ${n} дарс`:''))};
  $('#g7').addEventListener('input',()=>{endTouched=true;dur()});['g2','g4'].forEach(k=>$('#'+k).addEventListener('change',()=>{autoEnd();dur()}));
  $('#gdays').addEventListener('click',e=>{const b=e.target.closest('[data-gd]');if(b){b.classList.toggle('on');dur()}});setTimeout(dur,0);
  const setDays=(days,time)=>{document.querySelectorAll('#gdays .chip').forEach(c=>c.classList.toggle('on',days.includes(+c.dataset.gd)));if(time)$('#g5').value=time};
  $('#gtpl').addEventListener('click',e=>{const b=e.target.closest('[data-gt]');if(!b)return;const x=DB.tpl.sched.find(x=>x.id===+b.dataset.gt);setDays(x.days,x.time);document.querySelectorAll('#gtpl .chip').forEach(c=>c.classList.toggle('on',c===b))});
  const autoName=()=>{if(ed)return;const c=byId('courses',+fv('g2'));if(!c)return;const pre=(c.site?.key||latin(c.name).slice(0,2)).slice(0,2).toUpperCase();let n=1;while(DB.groups.some(g=>g.name===pre+'-'+pad(n)))n++;$('#g1').value=pre+'-'+pad(n);if(c.site?.days)setDays(c.site.days)};
  $('#g2').addEventListener('change',autoName);autoName();
 },
 grpCard(id){
  const g=byId('groups',id),c=courseOf(g),es=groupEnr(id),teach=ME.role==='teacher';
  modal(`<div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;padding-right:44px"><h2>${esc(g.name)} · ${esc(c.name)}</h2>${isDir()?`<span class="rowacts"><button class="btn sm" data-act="newGroup" data-id="${id}">✎ ${t('edit')}</button><button class="btn sm dan" data-del="groups:${id}">${t('del')}</button></span>`:''}</div><p style="color:var(--mute);margin:0">${g.days.map(d=>WD[lang][d]).join(', ')} · ${esc(g.time)} · ${t('room')} ${esc(g.room||'—')}${teach?'':' · '+esc(byId('users',g.teacherId)?.name||'')} · ${fd(g.start)} – ${fd(gEnd(g))}</p>
  <div class="sec">${tbl([t('student'),t('status'),{l:t('attendance'),r:1},{l:t('avgGrade'),r:1}],es.map(e=>{const s=byId('students',e.studentId);if(!s)return '';return `<tr class="${teach?'':'click'}" ${teach?'':`data-stu="${s.id}"`}>${td(t('student'),`<b>${esc(stuName(s))}</b>`)}${td(t('status'),badge(e.status))}${td(t('attendance'),pc(attStats(s.id,id).pct),1)}${td(t('avgGrade'),avgTxt(avgGrade(s.id,id)),1)}</tr>`}).filter(Boolean))}</div>
  <div class="fa">${NAV[ME.role].includes('journal')?`<a class="btn pri" href="#journal" data-jgo="${id}">${t('n_journal')} →</a>`:''}${isDir()&&es.some(e=>e.status==='active')?`<button class="btn" data-act="finishGroup" data-id="${id}">🎓 ${t('finishGroup')}</button>`:''}</div>`);
 },
 newHw(){const g=P.hg||myGroups()[0]?.id;form('+ '+t('newHw'),`${sel('h0',t('group'),myGroups().map(x=>`<option value="${x.id}" ${x.id===g?'selected':''}>${esc(x.name)} · ${esc(courseOf(x).name)}</option>`).join(''))}<label for="htpl">${t('fromTpl')}</label><select id="htpl"></select>${inp('h1',t('title'))}<label for="h2">${t('desc')}</label><textarea id="h2"></textarea>${inp('h3',t('due'),'date',addD(TODAY,5))}<label class="chk"><input type="checkbox" id="hsave"> ${t('saveTpl')}</label>`,()=>{const gid=+fv('h0');DB.hw.push({id:nid(),groupId:gid,title:fv('h1'),desc:fv('h2'),created:TODAY,due:fv('h3')});if($('#hsave').checked)DB.tpl.hw.push({id:nid(),courseId:byId('groups',gid)?.courseId,title:fv('h1'),desc:fv('h2'),days:Math.max(1,diffD(TODAY,fv('h3')))})});
  const fillT=()=>{const c=byId('groups',+fv('h0'))?.courseId,list=DB.tpl.hw.filter(x=>x.courseId===c);$('#htpl').innerHTML=`<option value="">— ${t('noTpl')} —</option>`+list.map(x=>`<option value="${x.id}">${esc(x.title)}</option>`).join('')};
  $('#h0').addEventListener('change',fillT);fillT();
  $('#htpl').addEventListener('change',e=>{const x=DB.tpl.hw.find(x=>x.id===+e.target.value);if(!x)return;$('#h1').value=x.title;$('#h2').value=x.desc;$('#h3').value=addD(TODAY,x.days||5)});
 },
 hwCard(id){
  const h=byId('hw',id),es=groupEnr(h.groupId).filter(e=>e.status!=='dropped'||DB.subs.some(s=>s.hwId===id&&s.studentId===e.studentId));
  modal(`<h2>${esc(h.title)}</h2><p style="color:var(--mute);margin:0">${esc(h.desc)} · ${t('due')}: ${fd(h.due)}</p><p class="hint">${t('scoreRule')} → ${t('n_journal')}</p><div class="sec">${es.map(e=>{const s=byId('students',e.studentId),sb=DB.subs.find(x=>x.hwId===id&&x.studentId===e.studentId);if(!s)return '';
    return `<div class="lc"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><b>${esc(stuName(s))}</b>${sb?`<span class="bd ok">${t('hwDone')} · ${fd(sb.date)}</span>`:`<span class="bd out">${t('notSubmitted')}</span>`}</div>${sb?`${sb.text?`<p style="margin:8px 0 0;overflow-wrap:anywhere;font-size:14px">${esc(sb.text)}</p>`:''}${fileTiles(sb.files)}`:''}</div>`}).join('')}</div><div class="fa"><button class="btn dan" data-delhw="${id}">${t('del')}</button></div>`);
  hydrateFiles($('#ovB'));
 },
 submitHw(id){
  const h=byId('hw',id);let files=[];
  modal(`<h2>${esc(h.title)}</h2><p style="color:var(--mute);margin:0 0 6px">${esc(h.desc)}</p><p class="hint">${t('due')}: ${fdy(h.due)}</p>
  <form id="sf"><label for="sa">${t('answer')}</label><textarea id="sa" placeholder="${t('answerPh')}"></textarea>
  <label for="sfile">${t('files')}</label><label class="dropz" id="dz" for="sfile"><span class="ic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.4 11.1l-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/></svg></span><span><b>${t('attach')}</b><small>${t('attachHint')}</small></span></label>
  <input id="sfile" class="vh" type="file" multiple accept="image/*,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.zip,.rar,.txt,.html,.css,.js,.mp4">
  <div class="files" id="flist"></div><p class="hint" id="ftot"></p><p class="err" id="sErr"></p>
  <div class="fa"><button class="btn pri">${t('submit')}</button><button type="button" class="btn" data-close>${t('cancel')}</button></div></form>`);
  const draw=()=>{const tot=files.reduce((a,f)=>a+f.size,0);$('#flist').innerHTML=files.map((f,i)=>`<div class="fi">${/^image\//.test(f.type)?`<img src="${URL.createObjectURL(f)}" alt="">`:`<div class="ext">${esc((f.name.split('.').pop()||'').toUpperCase().slice(0,4))}</div>`}<b>${esc(f.name)}</b><span>${fsize(f.size)}</span><button type="button" data-rmf="${i}" aria-label="×">×</button></div>`).join('');$('#ftot').textContent=files.length?fsize(tot)+' / 25 МБ':'';$('#sErr').textContent=tot>MAXF?t('tooBig'):''};
  const add=list=>{files=files.concat([...list]);draw()};
  $('#sfile').addEventListener('change',e=>{add(e.target.files);e.target.value=''});
  const dz=$('#dz');['dragover','dragenter'].forEach(ev=>dz.addEventListener(ev,e=>{e.preventDefault();dz.classList.add('over')}));['dragleave','drop'].forEach(ev=>dz.addEventListener(ev,e=>{e.preventDefault();dz.classList.remove('over')}));dz.addEventListener('drop',e=>add(e.dataTransfer.files));
  $('#flist').addEventListener('click',e=>{const b=e.target.closest('[data-rmf]');if(b){e.preventDefault();e.stopPropagation();files.splice(+b.dataset.rmf,1);draw()}});
  $('#sf').addEventListener('submit',async e=>{e.preventDefault();const text=$('#sa').value.trim(),tot=files.reduce((a,f)=>a+f.size,0);
    if(!text&&!files.length){$('#sErr').textContent=t('needAnswer');return}if(tot>MAXF){$('#sErr').textContent=t('tooBig');return}
    const sub={id:nid(),hwId:id,studentId:ME.studentId,text,date:TODAY,files:[]};
    if(TOK)$('#sf .btn.pri').disabled=true;
    try{for(const [i,f] of files.entries()){if(TOK){const ext=(f.name.split('.').pop()||'bin').toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,6)||'bin';sub.files.push({url:await upFile('hw/'+sub.id+'_'+i+'.'+ext,f,f.type),name:f.name,size:f.size,type:f.type});continue}const key='s'+sub.id+'_'+i;await IDB.put(key,f);sub.files.push({key,name:f.name,size:f.size,type:f.type})}}catch(err){if($('#sf .btn.pri'))$('#sf .btn.pri').disabled=false;$('#sErr').textContent='⚠ '+(err&&err.message||'files');return}
    DB.subs.push(sub);saveDB();closeM();toast(t('hwDone'));render();
  });
 },
 mySub(id){const sb=byId('subs',id),h=byId('hw',sb.hwId);modal(`<h2>${esc(h.title)}</h2><p class="hint">${t('hwDone')}: ${fdy(sb.date)}${sb.grade!=null?' · '+t('checked')+': '+sb.grade+'/100':''}</p>${sb.text?`<div class="sec"><h3>${t('myAnswer')}</h3><p style="overflow-wrap:anywhere">${esc(sb.text)}</p></div>`:''}${sb.files?.length?`<div class="sec"><h3>${t('files')}</h3>${fileTiles(sb.files)}</div>`:''}<div class="fa"><button class="btn" data-close>${t('close')}</button></div>`);hydrateFiles($('#ovB'))},
 newLead(btn){const ed=btn?.dataset?.id?byId('leads',+btn.dataset.id):null;const ev=ed?leadEv(ed):null;
  if(ev==='opening'||ev==='trial')return leadEditEvent(ed,ev);
  form((ed?t('edit'):'+ '+t('newLead')),`<div class="f2">${inp('l1',t('fullName'),'text',ed?.name||'')}${inp('l2',t('phone'),'tel',ed?.phone||'',true,'placeholder="+992"')}${sel('l3',t('course'),`<option value="">— ${L2('не выбран','интихоб нашудааст')} —</option>`+DB.courses.map(c=>`<option value="${c.id}" ${c.id===ed?.courseId?'selected':''}>${esc(c.name)}</option>`).join(''))}${sel('l4',t('source'),opts(SRC,ed?.source||'insta',x=>t('src_'+x)))}</div>${inp('l5',t('note'),'text',ed?.note||'',false)}`,()=>{const l={name:fv('l1'),phone:fv('l2'),courseId:fv('l3')?+fv('l3'):null,source:fv('l4'),note:fv('l5')};if(ed){Object.assign(ed,l);leadPush(ed,{name:l.name,phone:l.phone,course:byId('courses',l.courseId)?.name||'',note:l.note})}else DB.leads.push({id:nid(),...l,status:'new',date:TODAY,branchId:newBr()})})},
 leadToStudent(btn){const l=byId('leads',+btn.dataset.id),[first,...rest]=l.name.split(' ');const g=DB.groups.find(x=>x.courseId===l.courseId&&gEnd(x)>=TODAY);ACT.newStudent(null,{first,last:rest.join(' '),phone:l.phone,source:l.source,groupId:g?.id,leadId:l.id})},
 newContent(btn){const tab=P.ct==='jobs'?'jobs':'news',ed=btn?.dataset?.id?byId(tab,+btn.dataset.id):null;form((ed?t('edit'):'+ '+(tab==='news'?t('addNews'):t('addJob'))),`<div class="f2">${inp('c1',t('title'),'text',ed?.title||'')}${inp('c3',t('titleTj'),'text',ed?.titleTj||'',false)}<div><label for="c2">${t('text')}</label><textarea id="c2" required>${esc(ed?.text||'')}</textarea></div><div><label for="c4">${t('textTj')}</label><textarea id="c4">${esc(ed?.textTj||'')}</textarea></div></div>${tab==='jobs'?inp('c5',t('tags'),'text',ed?.tags||'Оффлайн, Истаравшан',false):''}`,()=>{const x={title:fv('c1'),text:fv('c2'),titleTj:fv('c3'),textTj:fv('c4')};if(tab==='jobs')x.tags=fv('c5');if(ed)Object.assign(ed,x);else DB[tab].push({id:nid(),date:TODAY,...x})})},
 newUser(btn){
  const ed=btn?.dataset?.id?byId('users',+btn.dataset.id):null,ph={};
  form((ed?t('edit'):'+ '+t('addUser')),`<div class="f2">${inp('u1',t('first'),'text',ed?ed.name.split(' ')[0]:'')}${inp('u6',t('last'),'text',ed?ed.name.split(' ').slice(1).join(' '):'')}${sel('u2',t('role'),opts(isOwner()?['teacher','admin','accountant','partner','manager','director']:['teacher','admin','accountant'],ed?.role||'teacher',x=>t('r_'+x)))}${inp('u5',t('phone'),'tel',ed?.phone||'',false,'placeholder="+992"')}${inp('u3',t('login'),'text',ed?.login||'',true,'autocomplete="off" autocapitalize="none"')}${ed?'':inp('u4',t('pass'),'text',makePass(),true,'readonly')}</div>${isOwner()&&DB.branches.length>1?sel('ub',t('branch'),DB.branches.map(b=>`<option value="${b.id}" ${b.id===(ed?.branchId??newBr())?'selected':''}>${esc(b.name)}</option>`).join('')):''}<div class="sec" style="margin-top:14px"><h3>${t('photoOpt')}</h3>${photoField('uph',ed)}</div><p class="hint" id="roleHint" style="color:var(--lime)"></p><p class="hint">${t('loginAuto')} ${ed?'':t('passAuto')}</p>`,()=>{
    const login=fv('u3').toLowerCase();if(DB.users.some(u=>u.login===login&&u!==ed)){$('#mfErr').textContent=t('loginTaken');return false}
    const x={name:(fv('u1')+' '+fv('u6')).trim(),role:fv('u2'),phone:fv('u5'),login};x.branchId=x.role==='director'?null:($('#ub')?+fv('ub'):(ed?.branchId??newBr()));
    if(ed){Object.assign(ed,x);if(ph.file)setAvatar(ed,ph.file).then(render);return}
    const u={id:nid(),...x,pass:fv('u4')};DB.users.push(u);if(ph.file)setAvatar(u,ph.file).then(render);return ()=>showCreds([u]);
  });
  bindPhoto('uph',ph);
  const lg=$('#u3');let manual=!!ed;lg.addEventListener('input',()=>{manual=true});
  const auto=()=>{if(!manual)lg.value=makeLogin(fv('u1'),fv('u6'),DB.users)};$('#u1').addEventListener('input',auto);$('#u6').addEventListener('input',auto);
  const rh=()=>{$('#roleHint').textContent=t('rd_'+$('#u2').value)};$('#u2').addEventListener('change',rh);rh();
 },
 printReport(){const old=document.title;document.title=$('#paper .rt')?.textContent+' '+($('#paper .rp b')?.textContent||'');try{window.print()}catch(e){toast(rt('pdfHint'))}setTimeout(()=>{document.title=old},500)},
 allPresent(){const g=byId('groups',P.jg);groupEnr(g.id).filter(e=>e.date<=P.jd&&!(e.status==='dropped'&&e.endDate<P.jd)).forEach(e=>{const k=g.id+'|'+P.jd+'|'+e.studentId;if(!DB.att[k])DB.att[k]='p'});saveDB();render();toast(t('saved'))},
 export(){const blob=new Blob([JSON.stringify(DB,null,1)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='zihn-backup-'+TODAY+'.json';document.body.appendChild(a);a.click();a.remove()},
 async copyAll(){try{await navigator.clipboard.writeText(JSON.stringify(DB));toast(t('copied'))}catch(e){toast('✗')}},
 clear(){confirmDel(()=>{DB={seq:2000,demo:false,users:[{id:1,login:'rahbar',pass:DEMO_PASS,role:'director',name:'Руководитель Zihn',phone:'',setup:1}],codeSeq:0,courses:DB.courses.map(c=>({...c})),groups:[],students:[],enr:[],att:{},grades:[],hw:[],subs:[],pays:[],exps:[],leads:[],news:DB.news,jobs:DB.jobs,apps:[],branches:DB.branches.slice(0,1),shop:DB.shop,tpl:DB.tpl,certs:[]};migrate(DB);ME=DB.users[0];try{localStorage.setItem('zihn-sys-me',1)}catch(e){}})},
 resetDemo(){DB=seed();DB.v3=true;migrate(DB);demoExtras();assignCodes(DB);saveDB();ME=DB.users.find(u=>u.login==='rahbar');try{localStorage.setItem('zihn-sys-me',ME.id)}catch(e){}render();toast(t('saved'))}
};

/* удаление: только руководитель */
function doDelete(kind,id){
  if(!(isDir()||(ME?.role==='accountant'&&['exps','incs','pays'].includes(kind)))||!DB[kind])return;
  if(kind==='certs'){confirmDel(()=>{DB.certs=DB.certs.filter(c=>c.id!==id)});return}
  confirmDel(()=>{
    if(kind==='students'){const s=byId('students',id);if(s)DB.users=DB.users.filter(u=>u.id!==s.userId&&u.id!==s.parentUserId);DB.enr=DB.enr.filter(e=>e.studentId!==id);DB.pays=DB.pays.filter(p=>p.studentId!==id);DB.grades=DB.grades.filter(g=>g.studentId!==id);DB.subs=DB.subs.filter(x=>x.studentId!==id);for(const k in DB.att)if(+k.split('|')[2]===id)delete DB.att[k]}
    if(kind==='groups'){DB.enr=DB.enr.filter(e=>e.groupId!==id);DB.hw=DB.hw.filter(h=>h.groupId!==id);for(const k in DB.att)if(+k.split('|')[0]===id)delete DB.att[k]}
    if(kind==='hw')DB.subs=DB.subs.filter(x=>x.hwId!==id);
    if(['leads','orders','apps'].includes(kind)){const it=byId(kind,id);if(it?.remoteId)leadHide([it.remoteId])}
    DB[kind]=DB[kind].filter(x=>x.id!==id);
  });
}

/* ================= ТЕКСТЫ НОВЫХ РАЗДЕЛОВ ================= */
Object.assign(T.ru,{r_manager:'Руководитель филиала',rd_manager:'Свой филиал: всё, кроме сайта и других филиалов',n_branches:'Филиалы',n_certs:'Сертификаты',n_templates:'Шаблоны',
 gSearch:'Поиск студента: ID, имя или телефон',branch:'Филиал',allBranches:'Все филиалы',brSub:'Каждый филиал работает отдельно, а здесь общая картина',addBranch:'Филиал',city:'Город',address:'Адрес',open:'Открыть',staffN:'Сотрудников',groupsN:'Групп',brNotEmpty:'В филиале есть группы или сотрудники. Сначала перенесите их.',
 fromTpl:'Из шаблона',noTpl:'без шаблона',saveTpl:'Сохранить как шаблон',tplSub:'Готовые заготовки, чтобы не писать всё заново',t_sched:'Расписание',t_hw:'Домашние задания',t_msg:'Сообщения',t_cert:'Сертификаты',addTpl:'Шаблон',tplName:'Название',vars:'Подставляется само',m_pay:'Напоминание об оплате',m_absent:'Пропуск урока (родителю)',m_lesson:'Напоминание об уроке',remind:'Напомнить',tellParent:'Сообщить родителю',write:'Написать',
 addFind:'Найдите студента в базе',addFindSub:'Если человек уже учился у нас, не регистрируйте заново: найдите и запишите в новую группу.',addNew:'Новый студент',notFound:'Не найден в базе. Нажмите «Новый студент».',enrollHere:'Записать',already:'уже учится в этой группе',studiedAt:'Учился',
 certsSub:'Выдаются сами, когда студент оканчивает курс с баллом от {n} из 100',issued:'Выданы',notIssued:'Без сертификата',certNo:'Номер',print:'Печать',withScore:'С баллом',noScore:'Без балла',certTpl:'Шаблон сертификата',certDef:'Основной шаблон',certGiven:'Сертификат выдан',certDenied:'Сертификат не выдан: балл {s} меньше {n}',giveAnyway:'Выдать вручную',finishGroup:'Завершить курс для группы',finishGroupQ:'Отметить всех, кто учится, как окончивших? Сертификаты выдадутся тем, у кого балл от {n}.',myCerts:'Мои сертификаты',minScore:'Минимальный балл для сертификата',
 tplBuiltin:'Встроенный дизайн Zihn',tplImage:'Свой шаблон (картинка)',bgImg:'Картинка шаблона (A4 горизонтально)',fields:'Поля на шаблоне',f_name:'Имя',f_course:'Курс',f_score:'Балл',f_date:'Дата',f_no:'Номер',posX:'X, %',posY:'Y, %',fsize:'Размер',fcolor:'Цвет',preview:'Предпросмотр',setDefault:'Сделать основным',isDefault:'Основной',
 siteSub:'Всё, что видно на сайте: курсы, книги, мерч, новости и вакансии',s_courses:'Курсы',s_shop:'Книги и мерч',publish:'Опубликовать на сайте',published:'Опубликовано на сайте',pubNever:'Ещё не публиковалось',pubOff:'Онлайн-база не подключена: изменения сохранятся здесь и появятся на сайте после подключения (SETUP.md).',ownerKey:'Ключ публикации',onSite:'На сайте',hidden:'Скрыт',siteEdit:'Страница курса на сайте',nameTj:'Название (тоҷикӣ)',descRu:'Описание (рус.)',descTj:'Описание (тоҷ.)',whoRu:'Для кого (рус.)',whoTj:'Для кого (тоҷ.)',finalRu:'Итоговый проект (рус.)',finalTj:'Итоговый проект (тоҷ.)',progRu:'Программа (рус.), каждый урок с новой строки',progTj:'Программа (тоҷ.), каждый урок с новой строки',lessonMin:'Длина урока, минут',onlineToo:'Есть онлайн-версия',showSite:'Показывать на сайте',promoOn:'Метка «скидка на 1-й месяц»',
 product:'Товар',kind:'Вид',k_book:'Книга',k_merch:'Мерч',st_sale:'В продаже',st_soon:'Скоро',img:'Фото',imgHint:'PNG или JPG, лучше на прозрачном фоне',variants:'Печатная и электронная версии',nameRu:'Название (рус.)',subRu:'Подпись (рус.)',subTj:'Подпись (тоҷ.)',titleTj:'Заголовок (тоҷ.)',textTj:'Текст (тоҷ.)',tags:'Метки через запятую',
 helpT:'Как пользоваться',
 h_students:['Сверху есть поиск: начните писать имя или телефон.','«+ Студент» сначала ищет человека в базе. Нашли — записывайте в группу без новой регистрации.','Нажмите на строку, чтобы открыть карточку: оплаты, баллы, доступ, сообщения.'],
 h_groups:['«+ Группа»: выберите курс, и система сама предложит название и дни.','Шаблон расписания ставит дни и время одним нажатием.','В карточке группы есть кнопка «Завершить курс»: всем выдаются сертификаты.'],
 h_journal:['Выберите день урока в ленте сверху.','Отметьте «Был / Не был». Кнопка «Все были» отмечает всех сразу.','Поставьте баллы: ДЗ до 50 и активность до 50. Итог считается сам.'],
 h_homework:['«+ Задание»: выберите группу и шаблон, текст подставится сам.','Отметьте «Сохранить как шаблон», чтобы использовать задание в следующих группах.'],
 h_certs:['Сертификат выдаётся сам, когда студента отмечают «Окончил» и его балл от минимального.','Нажмите «Печать», выберите «с баллом» или «без балла».','Свой дизайн сертификата добавляется в разделе «Шаблоны».'],
 h_templates:['Расписание: готовые дни и время для новых групп.','Домашние задания: библиотека заданий по курсам.','Сообщения: тексты для WhatsApp, имя и сумма подставятся сами.','Сертификаты: основной дизайн и ваши шаблоны.'],
 h_content:['Измените курс, книгу или товар и нажмите «Сохранить».','Когда всё готово, нажмите «Опубликовать на сайте».'],
 h_branches:['Выберите филиал вверху, чтобы видеть только его данные.','«Все филиалы» показывает общую картину центра.','Руководителю филиала создайте вход в «Сотрудниках» с ролью «Руководитель филиала».'],
 h_finance:['«+ Оплата»: выберите студента, сумма подставится сама.','В «Должниках» есть кнопка «Напомнить», она отправляет сообщение в WhatsApp.'],
 h_leads:['Заявки с сайта приходят сюда сами.','«Записать →» создаёт студента из заявки.']
});
Object.assign(T.tj,{r_manager:'Роҳбари филиал',rd_manager:'Филиали худ: ҳама чиз, ғайр аз сайт ва филиалҳои дигар',n_branches:'Филиалҳо',n_certs:'Сертификатҳо',n_templates:'Қолабҳо',
 gSearch:'Ҷустуҷӯи донишҷӯ: ID, ном ё телефон',branch:'Филиал',allBranches:'Ҳамаи филиалҳо',brSub:'Ҳар филиал алоҳида кор мекунад, дар ин ҷо манзараи умумӣ',addBranch:'Филиал',city:'Шаҳр',address:'Суроға',open:'Кушодан',staffN:'Кормандон',groupsN:'Гурӯҳҳо',brNotEmpty:'Дар филиал гурӯҳ ё корманд ҳаст. Аввал онҳоро интиқол диҳед.',
 fromTpl:'Аз қолаб',noTpl:'бе қолаб',saveTpl:'Ҳамчун қолаб нигоҳ доштан',tplSub:'Тайёрҳо, то ҳама чизро аз нав нанависед',t_sched:'Ҷадвал',t_hw:'Вазифаҳои хонагӣ',t_msg:'Паёмҳо',t_cert:'Сертификатҳо',addTpl:'Қолаб',tplName:'Ном',vars:'Худкор гузошта мешавад',m_pay:'Хотиррасонии пардохт',m_absent:'Ғоиб будан (ба волидайн)',m_lesson:'Хотиррасонии дарс',remind:'Хотиррасон кардан',tellParent:'Ба волидайн хабар додан',write:'Навиштан',
 addFind:'Донишҷӯро дар пойгоҳ ёбед',addFindSub:'Агар шахс аллакай дар мо хонда бошад, аз нав сабт накунед: ёбед ва ба гурӯҳи нав сабт кунед.',addNew:'Донишҷӯи нав',notFound:'Дар пойгоҳ ёфт нашуд. «Донишҷӯи нав»-ро пахш кунед.',enrollHere:'Сабт кардан',already:'аллакай дар ин гурӯҳ мехонад',studiedAt:'Хондааст',
 certsSub:'Вақте донишҷӯ курсро бо холи аз {n} аз 100 хатм мекунад, худкор дода мешавад',issued:'Дода шуд',notIssued:'Бе сертификат',certNo:'Рақам',print:'Чоп',withScore:'Бо хол',noScore:'Бе хол',certTpl:'Қолаби сертификат',certDef:'Қолаби асосӣ',certGiven:'Сертификат дода шуд',certDenied:'Сертификат дода нашуд: хол {s} аз {n} кам аст',giveAnyway:'Дастӣ додан',finishGroup:'Курсро барои гурӯҳ анҷом додан',finishGroupQ:'Ҳамаи таҳсилкунандагонро хатмкарда қайд кунем? Сертификат ба онҳое дода мешавад, ки холашон аз {n} аст.',myCerts:'Сертификатҳои ман',minScore:'Холи ҳадди ақал барои сертификат',
 tplBuiltin:'Дизайни дохилии Zihn',tplImage:'Қолаби худ (расм)',bgImg:'Расми қолаб (A4 уфуқӣ)',fields:'Майдонҳо дар қолаб',f_name:'Ном',f_course:'Курс',f_score:'Хол',f_date:'Сана',f_no:'Рақам',posX:'X, %',posY:'Y, %',fsize:'Андоза',fcolor:'Ранг',preview:'Пешнамоиш',setDefault:'Асосӣ кардан',isDefault:'Асосӣ',
 siteSub:'Ҳар он чи дар сайт дида мешавад: курсҳо, китобҳо, мерч, хабарҳо ва ҷойҳои корӣ',s_courses:'Курсҳо',s_shop:'Китоб ва мерч',publish:'Дар сайт нашр кардан',published:'Дар сайт нашр шуд',pubNever:'Ҳанӯз нашр нашудааст',pubOff:'Пойгоҳи онлайн пайваст нест: тағйирот дар ин ҷо нигоҳ дошта мешавад ва пас аз пайвастшавӣ дар сайт пайдо мешавад (SETUP.md).',ownerKey:'Калиди нашр',onSite:'Дар сайт',hidden:'Пинҳон',siteEdit:'Саҳифаи курс дар сайт',nameTj:'Ном (тоҷикӣ)',descRu:'Тавсиф (рус.)',descTj:'Тавсиф (тоҷ.)',whoRu:'Барои кӣ (рус.)',whoTj:'Барои кӣ (тоҷ.)',finalRu:'Лоиҳаи ниҳоӣ (рус.)',finalTj:'Лоиҳаи ниҳоӣ (тоҷ.)',progRu:'Барнома (рус.), ҳар дарс дар сатри нав',progTj:'Барнома (тоҷ.), ҳар дарс дар сатри нав',lessonMin:'Давомнокии дарс, дақиқа',onlineToo:'Версияи онлайн ҳаст',showSite:'Дар сайт нишон додан',promoOn:'Нишони «тахфиф барои моҳи 1»',
 product:'Мол',kind:'Намуд',k_book:'Китоб',k_merch:'Мерч',st_sale:'Дар фурӯш',st_soon:'Ба наздикӣ',img:'Акс',imgHint:'PNG ё JPG, беҳтараш бо заминаи шаффоф',variants:'Версияҳои чопӣ ва электронӣ',nameRu:'Ном (рус.)',subRu:'Тавзеҳ (рус.)',subTj:'Тавзеҳ (тоҷ.)',titleTj:'Сарлавҳа (тоҷ.)',textTj:'Матн (тоҷ.)',tags:'Нишонаҳо бо вергул',
 helpT:'Чӣ тавр истифода бурдан',
 h_students:['Дар боло ҷустуҷӯ ҳаст: ном ё телефонро нависед.','«+ Донишҷӯ» аввал шахсро дар пойгоҳ меҷӯяд. Ёфтед — бе сабти нав ба гурӯҳ сабт кунед.','Ба сатр пахш кунед, то корт кушода шавад: пардохт, хол, дастрасӣ, паёмҳо.'],
 h_groups:['«+ Гурӯҳ»: курсро интихоб кунед, система ном ва рӯзҳоро худ пешниҳод мекунад.','Қолаби ҷадвал рӯз ва вақтро бо як пахш мегузорад.','Дар корти гурӯҳ тугмаи «Курсро анҷом додан» ҳаст: ба ҳама сертификат дода мешавад.'],
 h_journal:['Рӯзи дарсро дар навори боло интихоб кунед.','«Ҳозир / Ғоиб»-ро қайд кунед. «Ҳама ҳозир буданд» ҳамаро якбора қайд мекунад.','Хол гузоред: вазифа то 50 ва фаъолнокӣ то 50. Ҳамагӣ худкор ҳисоб мешавад.'],
 h_homework:['«+ Вазифа»: гурӯҳ ва қолабро интихоб кунед, матн худ пур мешавад.','«Ҳамчун қолаб нигоҳ доштан»-ро қайд кунед, то вазифаро дар гурӯҳҳои оянда истифода баред.'],
 h_certs:['Сертификат вақте худкор дода мешавад, ки донишҷӯ «Хатм кард» қайд шавад ва холаш аз ҳадди ақал бошад.','«Чоп»-ро пахш кунед, «бо хол» ё «бе хол»-ро интихоб кунед.','Дизайни худро дар қисми «Қолабҳо» илова кунед.'],
 h_templates:['Ҷадвал: рӯз ва вақти тайёр барои гурӯҳҳои нав.','Вазифаҳои хонагӣ: китобхонаи вазифаҳо аз рӯи курс.','Паёмҳо: матнҳо барои WhatsApp, ном ва маблағ худ гузошта мешаванд.','Сертификатҳо: дизайни асосӣ ва қолабҳои шумо.'],
 h_content:['Курс, китоб ё молро тағйир диҳед ва «Нигоҳ доштан»-ро пахш кунед.','Вақте ҳама тайёр шуд, «Дар сайт нашр кардан»-ро пахш кунед.'],
 h_branches:['Филиалро дар боло интихоб кунед, то танҳо маълумоти онро бинед.','«Ҳамаи филиалҳо» манзараи умумиро нишон медиҳад.','Барои роҳбари филиал дар «Кормандон» бо нақши «Роҳбари филиал» вуруд созед.'],
 h_finance:['«+ Пардохт»: донишҷӯро интихоб кунед, маблағ худ пур мешавад.','Дар «Қарздорон» тугмаи «Хотиррасон кардан» ҳаст, он ба WhatsApp паём мефиристад.'],
 h_leads:['Аризаҳо аз сайт ба ин ҷо худ меоянд.','«Сабт кардан →» аз ариза донишҷӯ месозад.']
});

/* ================= ФИЛИАЛЫ ================= */
const brField=(id,cur)=>isOwner()&&DB.branches.length>1&&(curBr()==='all'||cur!=null)?sel(id,t('branch'),DB.branches.map(b=>`<option value="${b.id}" ${b.id===(cur??newBr())?'selected':''}>${esc(b.name)}</option>`).join('')):'';
const brVal=(id,cur)=>$('#'+id)?+fv(id):(cur??newBr());
VIEWS.branches=()=>{
  const cur=ym(TODAY);
  const card=b=>{P.br=b.id;const r=scoped(()=>({act:new Set(DB.enr.filter(e=>e.status==='active').map(e=>e.studentId)).size,groups:DB.groups.filter(g=>gEnd(g)>=TODAY).length,rev:sumPays(cur),exp:sumExps(cur),debt:DB.enr.reduce((a,e)=>a+Math.max(0,enrDue(e)-enrPaid(e)),0),staff:DB.users.filter(u=>['manager','admin','teacher'].includes(u.role)).length}));P.br='all';
    return `<div class="panel brc"><div style="display:flex;justify-content:space-between;gap:10px;align-items:start"><div><h2>${esc(b.name)}</h2><p class="sub" style="margin:4px 0 0">${esc([b.city,b.address,b.phone].filter(Boolean).join(' · '))}</p></div>${editBtns(`data-act="newBranch" data-id="${b.id}"`,DB.branches.length>1?`data-delbr="${b.id}"`:'')}</div>
    <div class="cards" style="margin:14px 0 10px">${kpi(t('active'),r.act)}${kpi(t('groupsN'),r.groups)}${kpi(t('revMonth'),money(r.rev),'',COL.lime)}${kpi(t('profit'),money(r.rev-r.exp),'',r.rev-r.exp>=0?COL.mint:COL.coral)}${kpi(t('debts'),money(r.debt),'',COL.amber)}${kpi(t('staffN'),r.staff)}</div>
    <button class="btn pri" data-gobr="${b.id}">${t('open')} →</button></div>`};
  const saved=P.br;const out=head('branches',t('brSub'),`<button class="btn pri" data-act="newBranch">+ ${t('addBranch')}</button>`)+`<div class="g2">${DB.branches.map(card).join('')}</div>`;P.br=saved;return out;
};
/* регистрация руководителя: при первом входе с временным паролем */
const needSetup=()=>ME&&(ME.setup||(!DB.demo&&ME.role==='director'&&ME.pass===DEMO_PASS));
ACT.setup=()=>{
  modal(`<h2>${t('regH')}</h2><p class="sub">${t('regSub')}</p><form id="regF" novalidate><div class="f2">${inp('r1',t('first'),'text',ME.setup?'':ME.name.split(' ')[0])}${inp('r2',t('last'),'text',ME.setup?'':ME.name.split(' ').slice(1).join(' '))}${inp('r3',t('phone'),'tel',ME.phone||'',false,'placeholder="+992"')}${inp('r4',t('login'),'text','',true,'autocomplete="off" autocapitalize="none"')}${inp('r5',t('newPass'),'password','',true,'autocomplete="new-password"')}${inp('r6',t('passAgain'),'password','',true,'autocomplete="new-password"')}</div>
  <ul class="rules" id="rRules">${['len','up','low','dig'].map(k=>`<li data-r="${k}">${t('pr_'+k)}</li>`).join('')}</ul><p class="err" id="rErr"></p><div class="fa"><button class="btn pri">${t('regBtn')}</button><button type="button" class="btn" data-close>${t('later')}</button></div></form>`);
  const lg=$('#r4');let manual=false;lg.addEventListener('input',()=>{manual=true});
  const auto=()=>{if(!manual)lg.value=makeLogin(fv('r1'),fv('r2'),DB.users.filter(u=>u!==ME))};$('#r1').addEventListener('input',auto);$('#r2').addEventListener('input',auto);
  $('#r5').addEventListener('input',()=>{const r=passRules($('#r5').value);document.querySelectorAll('#rRules li').forEach(li=>li.classList.toggle('ok',r[li.dataset.r]))});
  $('#regF').addEventListener('submit',e=>{e.preventDefault();const L=fv('r4').toLowerCase(),pw=$('#r5').value,err=m=>{$('#rErr').textContent=m};
    if(!fv('r1'))return err(t('first'));if(!okLogin(L))return err(t('badLg'));if(DB.users.some(u=>u!==ME&&u.login.toLowerCase()===L))return err(t('loginTaken'));
    if(!passOK(pw))return err(t('badNew'));if(pw!==$('#r6').value)return err(t('passDiff'));
    Object.assign(ME,{name:(fv('r1')+' '+fv('r2')).trim(),phone:fv('r3'),login:L,pass:pw});ME.setup=0;saveDB();closeM();render();showCreds([ME])});
};
ACT.syncNow=()=>syncLeads(true);
/* ---------- заказы с сайта ---------- */
const OSTAT=['new','paid','done','cancel'];
VIEWS.orders=()=>{const os=(DB.orders||[]).slice().sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id),f=P.of||'all',list=f==='all'?os:os.filter(o=>o.status===f);
  const sumBy=st=>os.filter(o=>o.status===st).reduce((a,o)=>a+(+o.sum||0),0);
  return head('orders',t('ordersSub'))+leadConn()+
  `<div class="cards">${kpi(t('o_new'),os.filter(o=>o.status==='new').length,'',COL.amber)}${kpi(t('o_paid'),money(sumBy('paid')+sumBy('done')),'',COL.mint)}${kpi(t('o_done'),os.filter(o=>o.status==='done').length)}</div>`+
  `<div class="chips" style="margin-bottom:12px">${['all',...OSTAT].map(k=>`<button class="chip ${f===k?'on':''}" data-of="${k}">${k==='all'?t('all'):t('o_'+k)} · ${k==='all'?os.length:os.filter(o=>o.status===k).length}</button>`).join('')}</div>`+
  (list.length?tbl([t('date'),'№',t('client'),t('items'),t('sum'),t('payWay'),t('status'),''],list.map(o=>{const d=phoneDigits(o.phone),hi=(lang==='tj'?'Салом, '+o.name+'! Фармоиши '+o.no+' дар Zihn AI.':'Здравствуйте, '+o.name+'! Ваш заказ '+o.no+' в Zihn AI.');
    return `<tr>${td(t('date'),fd(o.date))}${td('№',`<span class="num">${esc(o.no)}</span>`)}${td(t('client'),`<b>${esc(o.name)}</b><br><span class="num" style="color:var(--mute)">${esc(o.phone)}</span>`)}${td(t('items'),(o.items||[]).map(i=>`${esc(i.name)}${i.variant?` <span class="hint">(${esc(i.variant)})</span>`:''} × ${+i.q||1}`).join('<br>'))}${td(t('sum'),`<b class="num">${money(+o.sum||0)}</b>`,1)}${td(t('payWay'),`${esc(o.pay||'—')}<br><span class="hint">${esc(o.delivery||'')}</span>`)}${td(t('status'),`<select class="gsel" data-ord="${o.id}" aria-label="${t('status')}">${opts(OSTAT,o.status,x=>t('o_'+x))}</select>`)}${td('',`<span class="rowacts">${d?`<a class="btn sm wa" href="https://wa.me/${d}?text=${encodeURIComponent(hi)}" target="_blank" rel="noopener">${t('writeCl')}</a>`:''}${isDir()?editBtns('',`data-del="orders:${o.id}"`):''}</span>`,1)}</tr>`}))
   :`<div class="empty">${t('noOrders')}</div>`);
};
after.orders=()=>{document.querySelectorAll('[data-of]').forEach(b=>b.addEventListener('click',()=>{P.of=b.dataset.of;render()}));document.querySelectorAll('[data-ord]').forEach(el=>el.addEventListener('change',()=>{const o=(DB.orders||[]).find(x=>x.id===+el.dataset.ord);if(o){o.status=el.value;saveDB();toast(t('saved'));render()}}))};
/* ================= ОНЛАЙН-КУРСЫ (платформа Zihn Online) =================
   Данные платформы живут на сервере (таблицы ol_*). Здесь сотрудники подтверждают покупки,
   проверяют проекты, редактируют курсы и уроки с тестами, видят учеников и рейтинг. */
const LEARN_URL=SYS_URL.replace(/system\/?$/,'learn/');
const OL_TABS={orders:['director','manager','admin','accountant'],projects:['director','manager','teacher'],courses:['director','manager'],users:['director','manager','admin'],top:['director','manager','admin','accountant','teacher'],set:['director','manager']};
const olTabs=()=>Object.keys(OL_TABS).filter(k=>OL_TABS[k].includes(ME.role));
const olL=x=>x&&typeof x==='object'?(x[lang]||x.ru||x.tj||''):(x||'');
const olCourse=id=>(P.ol?.courses||[]).find(c=>String(c.id)===String(id));
const olCName=id=>olL(olCourse(id)?.data?.title)||('#'+id);
const olDate=s=>s?fd(String(s).slice(0,10)):'—';
async function olLoad(){try{P.ol=await rpc('ol_admin_data',{p_token:TOK});P.olErr=null}catch(e){P.olErr=e.message}if(location.hash==='#online')render()}
function parseVideo(s){s=String(s||'').trim();if(!s)return null;let m=s.match(/(?:youtu\.be\/|[?&]v=|embed\/|shorts\/|live\/)([\w-]{11})/);if(m)return {p:'yt',id:m[1]};
  if(/^[\w-]{11}$/.test(s))return {p:'yt',id:s};m=s.match(/mediadelivery\.net\/(?:embed|play)\/(\d+)\/([\w-]+)/);if(m)return {p:'bunny',lib:m[1],id:m[2]};
  if(/^https?:\/\/\S+\.(mp4|webm|m3u8)(\?\S*)?$/i.test(s))return {p:'url',id:s};return undefined}
const videoText=v=>!v||v.p==='own'?'':v.p==='yt'?'https://youtu.be/'+v.id:v.p==='bunny'?`https://iframe.mediadelivery.net/embed/${v.lib}/${v.id}`:v.id;
/* загрузка своего видео: сервер (функция ol-video) выдаёт одноразовую ссылку, файл идёт прямо в закрытое хранилище */
async function olUploadVideo(file,onProg){
  const ext=(file.name.split('.').pop()||'mp4').toLowerCase().replace(/[^a-z0-9]/g,'');
  const r=await fetch(SB+'/functions/v1/ol-video',{method:'POST',headers:{...sbH(),'Content-Type':'application/json'},body:JSON.stringify({action:'upload',token:TOK,ext,course:P.olEdit?.id||'new'})});
  const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||('HTTP '+r.status));
  await new Promise((res,rej)=>{const x=new XMLHttpRequest();x.open('PUT',j.url);x.setRequestHeader('Content-Type',file.type||'video/mp4');
    x.upload.onprogress=e=>{if(e.lengthComputable)onProg(e.loaded/e.total)};x.onload=()=>x.status<300?res():rej(new Error(x.status===413||/size|large/i.test(x.responseText)?t('olOwnBig'):(x.responseText||'HTTP '+x.status).slice(0,160)));x.onerror=()=>rej(new Error('net'));x.send(file)});
  return {p:'own',path:j.path,name:file.name,size:file.size};
}
const olRemoveVideo=path=>fetch(SB+'/functions/v1/ol-video',{method:'POST',headers:{...sbH(),'Content-Type':'application/json'},body:JSON.stringify({action:'remove',token:TOK,path})}).catch(()=>{});
const uidL=()=>'l'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
VIEWS.online=()=>{
  if(!TOK)return head('online',t('olSub'))+`<div class="empty">${t('olOffline')}</div>`;
  if(!P.ol&&!P.olLoading){P.olLoading=1;olLoad().finally(()=>{P.olLoading=0})}
  const tabs=olTabs();if(!tabs.includes(P.olTab)&&P.olTab!=='edit')P.olTab=tabs[0];
  const D=P.ol;
  const top=head('online',t('olSub'),`<a class="btn" href="${LEARN_URL}" target="_blank" rel="noopener">↗ ${t('olOpen')}</a><button class="btn" data-act="olReload">↻ ${t('refresh')}</button>`);
  if(P.olErr)return top+`<div class="empty">⚠ ${esc(P.olErr)}</div>`;
  if(!D)return top+`<div class="empty">…</div>`;
  if(P.olTab==='edit')return top+olEditor();
  const nO=D.orders.filter(o=>o.status==='new').length,nP=D.projects.filter(p=>p.status==='submitted').length,rev=D.orders.filter(o=>o.status==='approved').reduce((a,o)=>a+(+o.amount||0),0);
  return top+`<div class="cards">${kpi(t('olNewOrders'),nO,'',nO?COL.amber:undefined)}${kpi(t('olReview'),nP,'',nP?COL.amber:undefined)}${kpi(t('olStudents'),D.users.length)}${['director','manager','accountant'].includes(ME.role)?kpi(t('olRevenue'),money(rev),'',COL.mint):kpi(t('olCerts'),D.certs.length)}</div>
   <div class="chips" style="margin-bottom:14px">${tabs.map(k=>`<button class="chip ${P.olTab===k?'on':''}" data-olt="${k}">${t('olT_'+k)}${k==='orders'&&nO?` · ${nO}`:k==='projects'&&nP?` · ${nP}`:''}</button>`).join('')}</div>`+
   ({orders:olOrders,projects:olProjects,courses:olCourses,users:olUsers,top:olTop,set:olSet}[P.olTab]||(()=>''))(D);
};
const olStat=s=>`<span class="bd ${s==='new'||s==='submitted'?'warn':s==='approved'?'ok':'dan'}">${({new:t('o_new'),submitted:t('o_new'),approved:'✓',rejected:'✕'})[s]||s}</span>`;
function olOrders(D){
  const os=D.orders.slice().sort((a,b)=>(a.status==='new'?0:1)-(b.status==='new'?0:1)||b.id-a.id);
  if(!os.length)return `<div class="empty">${t('olNoOrders')}</div><p class="hint" style="margin-top:10px">${t('olCard')}</p>`;
  return tbl([t('date'),t('client'),t('olCourse'),{l:t('sum'),r:1},t('olReceipt'),t('status'),''],os.map(o=>`<tr>${td(t('date'),olDate(o.at))}${td(t('client'),`<b>${esc(o.name)}</b><br><span class="num hint">+${esc(o.phone)}</span>${o.note?`<br><span class="hint">${esc(o.note)}</span>`:''}`)}${td(t('olCourse'),esc(olCName(o.c)))}${td(t('sum'),`<b class="num">${money(+o.amount||0)}</b>`,1)}${td(t('olReceipt'),o.receipt?`<a href="${esc(o.receipt)}" target="_blank" rel="noopener">${/\.(png|jpe?g|webp|gif)$/i.test(o.receipt)?`<img src="${esc(o.receipt)}" alt="${t('olReceipt')}" style="width:56px;height:56px;object-fit:cover;border-radius:8px;border:1px solid var(--line)">`:'📄 '+t('olReceipt')}</a>`:'—')}${td(t('status'),olStat(o.status))}${td('',o.status==='new'?`<span class="rowacts"><button class="btn sm pri" data-olord="${o.id}" data-ok="1">✓ ${t('olApprove')}</button><button class="btn sm dan" data-olord="${o.id}" data-ok="0">${t('olReject')}</button></span>`:'',1)}</tr>`))+`<p class="hint" style="margin-top:10px">${t('olCard')}</p>`;
}
function olProjects(D){
  const ps=D.projects.slice().sort((a,b)=>(a.status==='submitted'?0:1)-(b.status==='submitted'?0:1)||b.id-a.id);
  if(!ps.length)return `<div class="empty">${t('olNoProj')}</div>`;
  return `<div class="lcards">${ps.map(p=>`<div class="panel" style="margin-bottom:12px"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><div><b>${esc(p.name)}</b> <span class="hint num">+${esc(p.phone)}</span><br><span class="hint">${esc(olCName(p.c))} · ${olDate(p.at)}</span></div>${olStat(p.status)}</div>
   <p style="margin:10px 0">${p.link?`🔗 <a href="${esc(p.link)}" target="_blank" rel="noopener">${esc(p.link)}</a>`:''}${p.file?`${p.link?'<br>':''}📎 <a href="${esc(p.file)}" target="_blank" rel="noopener">${esc(p.fileName||t('file'))}</a>`:''}</p>${p.note?`<p class="hint" style="white-space:pre-line">${esc(p.note)}</p>`:''}
   ${p.status==='submitted'?`<p style="margin-top:8px">${t('olTestsS')}: <b class="num">${p.tests??0}/100</b> · ${t('olTotal')}: <b class="num" id="pt${p.id}" data-tests="${p.tests??0}">—</b></p><div class="g2" style="margin:10px 0 0"><div><label for="ps${p.id}">${t('olScore')}</label><input id="ps${p.id}" type="number" min="0" max="100" value="90" data-pscore="${p.id}"></div><div><label for="pf${p.id}">${t('olFeedback')}</label><input id="pf${p.id}" maxlength="500"></div></div><div class="fa"><button class="btn pri" data-olproj="${p.id}" data-ok="1">✓ ${t('olAccept')}</button><button class="btn" data-olproj="${p.id}" data-ok="0">↺ ${t('olRework')}</button></div>`
     :`<p class="hint">${p.status==='approved'?`${t('olTestsS')} ${p.tests??'—'} · ${t('olProjS')} ${p.score??'—'} → <b>${t('olTotal')} ${p.total??'—'}</b> · ${(D.certs||[]).some(c=>c.user===p.user&&String(c.c)===String(p.c))?'🏅':t('olNoCert')}`:p.score!=null?t('olScore')+': <b>'+p.score+'</b>':''}${p.feedback?' · '+esc(p.feedback):''}</p>`}</div>`).join('')}</div>`;
}
function olCourses(D){
  const can=['director','manager'].includes(ME.role);
  return `${can?`<div class="tools"><button class="btn pri" data-act="olNewCourse">+ ${t('olAddCourse')}</button></div>`:''}`+(D.courses.length?tbl([t('olTitle'),t('olLessons'),{l:t('olPrice'),r:1},t('status'),''],D.courses.map(c=>`<tr>${td(t('olTitle'),`<b>${esc(olL(c.data.title))}</b><br><span class="hint">${esc(olL(c.data.short))}</span>`)}${td(t('olLessons'),(c.data.lessons||[]).length+(c.data.lessons||[]).some(l=>!l.video)?` <span class="bd warn">${t('olNoVideo')}</span>`:'')}${td(t('olPrice'),`<span class="num">${money(+c.data.price||0)}</span>`,1)}${td(t('status'),c.published?`<span class="bd ok">${t('olPub')}</span>`:`<span class="bd">${t('olDraft')}</span>`)}${td('',can?`<button class="btn sm" data-olc="${c.id}">✎ ${t('olEdit')}</button>`:'',1)}</tr>`)):`<div class="empty">—</div>`);
}
function olUsers(D){
  if(!D.users.length)return `<div class="empty">${t('olNoUsers')}</div>`;
  const cs=D.courses;
  return tbl([t('fullName'),t('phone'),'XP',t('olProgress'),t('olCerts'),''],D.users.map(u=>`<tr>${td(t('fullName'),`<b>${esc(u.name)}</b>${u.blocked?' <span class="bd dan">⛔</span>':''}<br><span class="hint">ID ${u.id} · ${olDate(u.at)}</span>`)}${td(t('phone'),`<span class="num">+${esc(u.phone)}</span>`)}${td('XP',`<b class="num">${u.xp}</b> <span class="hint">L${u.level}</span>`)}${td(t('olProgress'),(u.courses||[]).map(cid=>{const c=olCourse(cid),n=(c?.data?.lessons||[]).length,d=+(u.passed||{})[cid]||0;return `<div class="hint">${esc(olCName(cid))}: <b>${d}/${n}</b></div>`}).join('')||'—')}${td(t('olCerts'),u.certs||'—')}${td('',`<span class="rowacts"><select class="gsel" data-olgrant="${u.id}" aria-label="${t('olGrant')}" style="max-width:170px"><option value="">+ ${t('olGrant')}</option>${cs.filter(c=>!(u.courses||[]).includes(c.id)).map(c=>`<option value="${c.id}">${esc(olL(c.data.title))}</option>`).join('')}</select><button class="btn sm" data-olpw="${u.id}">🔑</button><button class="btn sm ${u.blocked?'':'dan'}" data-olblk="${u.id}" data-v="${u.blocked?0:1}">${u.blocked?t('olUnblock'):t('olBlock')}</button></span>`,1)}</tr>`));
}
function olTop(D){
  const us=D.users.filter(u=>u.xp>0).slice(0,20),hard=(D.hard||[]).filter(h=>+h.tries>1||+h.avg<85).sort((a,b)=>b.tries-a.tries||a.avg-b.avg).slice(0,8);
  const lname=(cid,lid)=>{const l=(olCourse(cid)?.data?.lessons||[]).find(x=>x.id===lid);return olL(l?.title)||lid};
  return `<div class="g2"><div class="panel"><h2>🏆 ${t('olT_top')}</h2>${us.length?us.map((u,i)=>`<div style="display:flex;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line)"><b class="num" style="width:28px;color:${i<3?'var(--lime)':'var(--mute)'}">${i+1}</b><span style="flex:1">${esc(u.name)}<br><span class="hint">L${u.level}${u.certs?' · 🏅 '+u.certs:''}</span></span><b class="num" style="color:var(--lime)">${u.xp}</b></div>`).join(''):`<p class="hint">—</p>`}</div>
   <div class="panel"><h2>🧩 ${t('olHard')}</h2><p class="sub">${t('olHardSub')}</p>${hard.length?hard.map(h=>`<div style="padding:8px 0;border-bottom:1px solid var(--line)"><b>${esc(lname(h.c,h.l))}</b><br><span class="hint">${esc(olCName(h.c))} · ${h.tries} ${t('olTries')} · ${h.avg}%</span></div>`).join(''):`<p class="hint">—</p>`}</div></div>`;
}
function olSet(D){const s=D.settings||{};return `<div class="panel" style="max-width:720px"><form id="olsf"><label for="os1">${t('olPayText')}</label><textarea id="os1">${esc(s.pay||'')}</textarea><label for="os2">${t('olPayTextTj')}</label><textarea id="os2">${esc(s.payTj||'')}</textarea><div class="g2" style="margin:0"><div><label for="os3">${t('olCertMin')}</label><input id="os3" type="number" min="0" max="100" value="${+s.certMin||60}"></div><div><label for="os4">${t('olWTests')}</label><input id="os4" type="number" min="0" max="100" value="${s.wTests??50}"></div><div><label for="os5">${t('olTriesN')}</label><input id="os5" type="number" min="1" max="20" value="${+s.tries||3}"></div></div><p class="hint" style="margin-top:10px">${t('olRuleP')}</p><div class="fa"><button class="btn pri">${t('save')}</button></div></form><p class="hint" style="margin-top:12px">${t('olCard')}</p></div>`}
/* ---------- редактор курса ---------- */
const OC_F=[['title','olTitle','text'],['short','olShort','text'],['desc','olDesc','area'],['project','olProject','area']];
function olEditor(){
  const c=P.olEdit,d=c.data,bi=(k,l)=>`<div class="g2" style="margin:0">${['ru','tj'].map(L=>`<div><label for="oc_${k}_${L}">${t(l)} · ${L.toUpperCase()}</label>${OC_F.find(f=>f[0]===k)[2]==='area'?`<textarea id="oc_${k}_${L}" data-ock="${k}.${L}">${esc(d[k]?.[L]||'')}</textarea>`:`<input id="oc_${k}_${L}" data-ock="${k}.${L}" value="${esc(d[k]?.[L]||'')}">`}</div>`).join('')}</div>`;
  const ls=d.lessons||[];
  return `<div class="tools"><button class="btn" data-act="olBack">← ${t('olBack')}</button></div>
  <div class="g2"><div class="panel"><h2>${t('olMain')}</h2><p class="hint" style="margin:4px 0 0">${t('olFolder')}</p>${bi('title','olTitle')}${bi('short','olShort')}${bi('desc','olDesc')}
    <div class="g2" style="margin:0"><div><label for="oc_price">${t('olPrice')}</label><input id="oc_price" type="number" min="0" step="1" data-ock="price" data-num="1" value="${d.price??''}"></div><div><label for="oc_old">${t('olOld')}</label><input id="oc_old" type="number" min="0" step="1" data-ock="oldPrice" data-num="1" value="${d.oldPrice??''}"></div>
     <div><label for="oc_color">${t('olColor')}</label><input id="oc_color" type="color" data-ock="color" value="${esc(d.color||'#0f5132')}" style="padding:4px;height:48px"></div><div><label for="oc_sort">${t('olSort')}</label><input id="oc_sort" type="number" value="${c.sort||0}" data-ocs="1"></div></div>
    <label>${t('olCover')}</label><div style="display:flex;gap:12px;align-items:center">${d.cover?`<img src="${esc(d.cover)}" alt="" style="width:120px;aspect-ratio:16/9;object-fit:cover;border-radius:10px;border:1px solid var(--line)">`:''}<label class="btn sm" style="margin:0">🖼 ${t('upPhoto')}<input type="file" id="oc_cover" accept="image/*" hidden></label>${d.cover?`<button type="button" class="btn sm dan" data-act="olCoverRm">✕</button>`:''}</div>
    ${bi('project','olProject')}
    <label class="chk" style="margin-top:14px"><input type="checkbox" id="oc_pub" ${c.published?'checked':''}> ${t('olPub')}</label></div>
   <div class="panel"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><h2>${t('olLessons')} · ${ls.length}</h2><button class="btn sm pri" data-act="olLesson">+ ${t('olAddLesson')}</button></div>
    <div style="margin-top:12px;display:grid;gap:8px">${ls.map((l,i)=>`<div style="display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:12px;background:var(--bg);border:1px solid var(--line)"><b class="num" style="width:22px;color:var(--mute)">${i+1}</b><span style="flex:1">${esc(olL(l.title)||'—')}<br><span class="hint">${l.dur?l.dur+' мин · ':''}${(l.quiz||[]).length} ${t('olQ').toLowerCase()}${l.free?` · <span style="color:var(--lime)">${t('olFree')}</span>`:''}${l.video?(l.video.p==='own'?' · 🎬 '+fsize(l.video.size||0):' · ▶ YouTube'):` · <span style="color:var(--amber)">${t('olNoVideo')}</span>`}</span></span>
     <button class="btn sm" data-olmv="${i}" data-d="-1" ${i?'':'disabled'} aria-label="↑">↑</button><button class="btn sm" data-olmv="${i}" data-d="1" ${i<ls.length-1?'':'disabled'} aria-label="↓">↓</button><button class="btn sm" data-oll="${i}" aria-label="${t('edit')}">✎</button><button class="btn sm dan" data-olld="${i}" aria-label="${t('del')}">✕</button></div>`).join('')||`<p class="hint">—</p>`}</div></div></div>
  <div class="fa"><button class="btn pri" data-act="olSaveCourse">💾 ${t('olSaveCourse')}</button>${c.id&&isOwner()?`<button class="btn dan" data-act="olDelCourse">${t('olDelCourse')}</button>`:''}</div>`;
}
function olLessonModal(i){
  const d=P.olEdit.data,L0=JSON.parse(JSON.stringify(i!=null?d.lessons[i]:{id:uidL(),title:{ru:'',tj:''},dur:'',desc:{ru:'',tj:''},video:null,free:!d.lessons?.length,quiz:[]}));
  const drawQ=()=>{$('#olqz').innerHTML=L0.quiz.map((q,k)=>`<div class="panel" style="padding:14px;margin-bottom:10px;background:var(--bg)"><div style="display:flex;gap:8px;align-items:center"><b class="num">${k+1}.</b><input data-qq="${k}" value="${esc(q.q||'')}" placeholder="${t('olQ')}" style="flex:1"><button type="button" class="btn sm dan" data-qdel="${k}" aria-label="${t('del')}">✕</button></div>
    ${[0,1,2,3].map(j=>`<div style="display:flex;gap:8px;align-items:center;margin-top:8px"><input type="radio" name="qa${k}" data-qa="${k}" value="${j}" ${q.a===j?'checked':''} style="width:20px;min-height:0;accent-color:var(--lime)" aria-label="${t('olRight')}"><input data-qo="${k}.${j}" value="${esc((q.o||[])[j]||'')}" placeholder="${t('olOpt')} ${j+1}"></div>`).join('')}</div>`).join('')};
  modal(`<h2>${t('olLesson')} ${i!=null?i+1:(d.lessons||[]).length+1}</h2><form id="olf" novalidate>
   <div class="g2" style="margin:0">${['ru','tj'].map(L=>`<div><label for="lt_${L}">${t('olTitle')} · ${L.toUpperCase()}</label><input id="lt_${L}" value="${esc(L0.title?.[L]||'')}"></div>`).join('')}</div>
   <h3 style="margin-top:16px">🎬 ${t('olOwnH')}</h3><div id="olvid" style="margin-top:8px"></div>
   <label for="lv">${t('olOwnOr')}</label><input id="lv" value="${esc(videoText(L0.video))}" placeholder="https://youtu.be/…">
   <div class="g2" style="margin:0"><div><label for="ld">${t('olDur')}</label><input id="ld" type="number" min="0" value="${L0.dur||''}"></div><div style="display:flex;align-items:end"><label class="chk" style="margin:0 0 12px"><input type="checkbox" id="lf" ${L0.free?'checked':''}> ${t('olFree')}</label></div></div>
   ${['ru','tj'].map(L=>`<label for="lds_${L}">${t('olLDesc')} · ${L.toUpperCase()}</label><textarea id="lds_${L}" style="min-height:70px">${esc(L0.desc?.[L]||'')}</textarea>`).join('')}
   <h3 style="margin-top:18px">📝 ${t('olQuiz')}</h3><p class="hint">${t('olQuizHint')}</p><div id="olqz" style="margin-top:10px"></div><button type="button" class="btn sm" id="olqadd">+ ${t('olAddQ')}</button>
   <p class="err" id="olerr"></p><div class="fa"><button class="btn pri">${t('save')}</button><button type="button" class="btn" data-close>${t('cancel')}</button></div></form>`);
  drawQ();
  let upBusy=false;
  const drawV=()=>{const v=L0.video&&L0.video.p==='own'?L0.video:null;
    $('#olvid').innerHTML=`${v?`<div class="panel" style="padding:12px;background:var(--bg);display:flex;align-items:center;gap:10px;flex-wrap:wrap"><span style="font-size:22px">✅</span><span style="flex:1"><b>${esc(v.name||'video')}</b><br><span class="hint">${fsize(v.size||0)} · ${t('olOwnOk')}</span></span><button type="button" class="btn sm dan" id="olvrm">${t('olOwnRm')}</button></div>`:''}
      <label class="btn ${v?'sm':''}" style="margin:8px 0 0">⬆ ${v?t('olOwnRep'):t('olOwnUp')}<input type="file" id="olvf" accept="video/mp4,video/webm,video/quicktime,video/x-m4v" hidden></label>
      <div id="olvp" hidden style="margin-top:10px"><div class="hint" id="olvpt">${t('olUploading')}…</div><div style="height:8px;border-radius:9px;background:var(--bg3);overflow:hidden;margin-top:6px"><i id="olvpb" style="display:block;height:100%;width:0;background:var(--lime);transition:width .2s"></i></div></div>
      <p class="hint" style="margin-top:8px">${t('olOwnHint')}</p>`;
    $('#olvrm')?.addEventListener('click',()=>{(P.olEdit.removed=P.olEdit.removed||[]).push(L0.video.path);L0.video=null;drawV()});
    $('#olvf').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;if(f.size>50*1024*1024&&!confirm(t('olOwnBig')+'\n\nOK?'))return;
      upBusy=true;$('#olvp').hidden=false;$('#olerr').textContent='';
      try{const nv=await olUploadVideo(f,x=>{$('#olvpb').style.width=Math.round(x*100)+'%';$('#olvpt').textContent=t('olUploading')+' · '+Math.round(x*100)+'%'});
        if(L0.video&&L0.video.p==='own')(P.olEdit.removed=P.olEdit.removed||[]).push(L0.video.path);L0.video=nv;$('#lv').value=''}
      catch(err){$('#olerr').textContent=t('olUpFail')+': '+err.message}finally{upBusy=false;drawV()}});
  };drawV();
  const box=$('#olqz');
  box.addEventListener('input',e=>{const el=e.target;if(el.dataset.qq!=null)L0.quiz[+el.dataset.qq].q=el.value;if(el.dataset.qo){const [k,j]=el.dataset.qo.split('.').map(Number);(L0.quiz[k].o=L0.quiz[k].o||[])[j]=el.value}});
  box.addEventListener('change',e=>{const el=e.target;if(el.dataset.qa!=null)L0.quiz[+el.dataset.qa].a=+el.value});
  box.addEventListener('click',e=>{const b=e.target.closest('[data-qdel]');if(b){L0.quiz.splice(+b.dataset.qdel,1);drawQ()}});
  $('#olqadd').addEventListener('click',()=>{L0.quiz.push({q:'',o:['','','',''],a:null});drawQ();box.lastElementChild?.querySelector('input')?.focus()});
  $('#olf').addEventListener('submit',e=>{e.preventDefault();const err=m=>{$('#olerr').textContent=m};
    L0.title={ru:fv('lt_ru'),tj:fv('lt_tj')};if(!L0.title.ru&&!L0.title.tj)return err(t('olTitle')+'?');
    if(upBusy)return err(t('olUpWait'));
    if($('#lv').value.trim()){const v=parseVideo($('#lv').value);if(v===undefined)return err(t('olVideoBad'));if(L0.video&&L0.video.p==='own')(P.olEdit.removed=P.olEdit.removed||[]).push(L0.video.path);L0.video=v}
    else if(!(L0.video&&L0.video.p==='own'))L0.video=null;
    L0.dur=+$('#ld').value||null;L0.free=$('#lf').checked;L0.desc={ru:$('#lds_ru').value.trim(),tj:$('#lds_tj').value.trim()};
    /* вопросы: убираем пустые варианты, верный ответ пересчитываем по новым номерам */
    const qs=[];for(const q of L0.quiz){if(!String(q.q||'').trim())continue;const keep=[];(q.o||[]).forEach((o,j)=>{if(String(o||'').trim())keep.push([j,String(o).trim()])});
      if(keep.length<2)return err(`${t('olQ')} «${q.q}»: 2–4 ${t('olOpt').toLowerCase()}`);const a=keep.findIndex(([j])=>j===q.a);if(a<0)return err(`${t('olNeedRight')}: «${q.q}»`);
      qs.push({q:String(q.q).trim(),o:keep.map(x=>x[1]),a})}
    L0.quiz=qs;d.lessons=d.lessons||[];if(i!=null)d.lessons[i]=L0;else d.lessons.push(L0);closeM();render()});
}
ACT.olReload=()=>{P.ol=null;render()};
ACT.olNewCourse=()=>{P.olEdit={id:null,published:false,sort:(P.ol?.courses||[]).length,data:{title:{ru:'',tj:''},short:{ru:'',tj:''},desc:{ru:'',tj:''},project:{ru:'',tj:''},price:250,lessons:[]}};P.olTab='edit';render()};
ACT.olBack=()=>{P.olTab='courses';P.olEdit=null;render()};
ACT.olLesson=()=>olLessonModal(null);
ACT.olCoverRm=()=>{delete P.olEdit.data.cover;render()};
ACT.olSaveCourse=async btn=>{const c=P.olEdit;if(!olL(c.data.title))return toast(t('olEmptyTitle'));btn.disabled=true;
  try{c.published=$('#oc_pub').checked;c.sort=+($('#oc_sort')?.value||0);const id=await rpc('ol_admin_course_save',{p_token:TOK,p_id:c.id,p_data:c.data,p_published:c.published,p_sort:c.sort});c.id=id;
    const keep=new Set((c.data.lessons||[]).map(l=>l.video&&l.video.path).filter(Boolean));(c.removed||[]).filter(x=>!keep.has(x)).forEach(olRemoveVideo);c.removed=[];toast(t('olSaved'));await olLoad()}catch(e){toast('⚠ '+e.message)}finally{btn.disabled=false}};
ACT.olDelCourse=()=>confirmDel(async()=>{try{await rpc('ol_admin_course_delete',{p_token:TOK,p_id:P.olEdit.id});P.olTab='courses';P.olEdit=null;await olLoad()}catch(e){toast('⚠ '+e.message)}});
after.online=()=>{
  document.querySelectorAll('[data-olt]').forEach(b=>b.addEventListener('click',()=>{P.olTab=b.dataset.olt;render()}));
  document.querySelectorAll('[data-olord]').forEach(b=>b.addEventListener('click',async()=>{const ok=b.dataset.ok==='1';b.disabled=true;
    try{const r=await rpc('ol_admin_order',{p_token:TOK,p_id:+b.dataset.olord,p_approve:ok});
      if(ok){const o=P.ol.orders.find(x=>x.id===+b.dataset.olord);/* продажа онлайн-курса попадает в «Финансы» как приход */
        (DB.incs=DB.incs||[]).push({id:nid(),date:TODAY,cat:'online',amount:+r.amount||0,note:'Zihn Online: '+olCName(r.c)+' · '+(o?.name||''),branchId:DB.branches[0]?.id??null,olOrder:r.id});saveDB()}
      toast(ok?t('olApproved'):t('olRejected'));await olLoad()}catch(e){toast('⚠ '+e.message);b.disabled=false}}));
  document.querySelectorAll('[data-olproj]').forEach(b=>b.addEventListener('click',async()=>{const id=+b.dataset.olproj,ok=b.dataset.ok==='1';b.disabled=true;
    try{const r=await rpc('ol_admin_project',{p_token:TOK,p_id:id,p_approve:ok,p_score:+($('#ps'+id)?.value||0),p_feedback:$('#pf'+id)?.value||''});toast(!ok?t('olRework'):r.cert?t('olCertIssued')+' · '+r.cert+' · '+t('olTotal')+' '+r.total:r.total!=null&&r.total<r.min?t('olNoCertMsg')+' ('+r.total+'/'+r.min+')':t('olGraded'));await olLoad()}catch(e){toast('⚠ '+e.message);b.disabled=false}}));
  document.querySelectorAll('[data-olc]').forEach(b=>b.addEventListener('click',()=>{const c=olCourse(b.dataset.olc);P.olEdit=JSON.parse(JSON.stringify(c));P.olTab='edit';render()}));
  document.querySelectorAll('[data-olgrant]').forEach(s=>s.addEventListener('change',async()=>{if(!s.value)return;try{await rpc('ol_admin_grant',{p_token:TOK,p_user:+s.dataset.olgrant,p_course:+s.value,p_on:true});toast(t('saved'));await olLoad()}catch(e){toast('⚠ '+e.message)}}));
  document.querySelectorAll('[data-olblk]').forEach(b=>b.addEventListener('click',async()=>{try{await rpc('ol_admin_user',{p_token:TOK,p_user:+b.dataset.olblk,p_blocked:b.dataset.v==='1',p_new_pass:null});await olLoad()}catch(e){toast('⚠ '+e.message)}}));
  document.querySelectorAll('[data-olpw]').forEach(b=>b.addEventListener('click',async()=>{const pw=makePass();try{await rpc('ol_admin_user',{p_token:TOK,p_user:+b.dataset.olpw,p_blocked:null,p_new_pass:pw});const u=P.ol.users.find(x=>x.id===+b.dataset.olpw);
    modal(`<h2>🔑 ${t('olResetPw')}</h2><p class="sub">${esc(u?.name||'')} · +${esc(u?.phone||'')}</p><p class="num" style="font-size:26px;margin:14px 0;color:var(--lime)">${esc(pw)}</p><div class="fa">${u?`<a class="btn wa" target="_blank" rel="noopener" href="https://wa.me/${esc(u.phone)}?text=${encodeURIComponent('Zihn Online\n'+LEARN_URL+'\n'+t('phone')+': +'+u.phone+'\n'+t('pass2')+': '+pw)}">WhatsApp</a>`:''}<button class="btn" data-close>OK</button></div>`)}catch(e){toast('⚠ '+e.message)}}));
  const sett=P.ol?.settings||{},wT=sett.wTests??50,mn=+sett.certMin||60;
  document.querySelectorAll('[data-pscore]').forEach(inp=>{const upd=()=>{const id=inp.dataset.pscore,el=$('#pt'+id),ts=+el.dataset.tests,sc=Math.max(0,Math.min(100,+inp.value||0)),tot=Math.round((ts*wT+sc*(100-wT))/100);el.innerHTML=`${tot}/100 <span class="bd ${tot>=mn?'ok':'dan'}">${tot>=mn?'🏅 '+t('olWillCert'):t('olNoCert')}</span>`};inp.addEventListener('input',upd);upd()});
  $('#olsf')?.addEventListener('submit',async e=>{e.preventDefault();try{await rpc('ol_admin_settings',{p_token:TOK,p_data:{pay:$('#os1').value,payTj:$('#os2').value,certMin:Math.max(0,Math.min(100,+$('#os3').value||60)),wTests:Math.max(0,Math.min(100,+$('#os4').value)),tries:Math.max(1,Math.min(20,+$('#os5').value||3))}});toast(t('saved'));await olLoad()}catch(x){toast('⚠ '+x.message)}});
  /* редактор курса: поля сразу пишутся в черновик */
  if(P.olTab==='edit'){const d=P.olEdit.data;
    document.querySelectorAll('[data-ock]').forEach(el=>el.addEventListener('input',()=>{const [k,L]=el.dataset.ock.split('.');const v=el.dataset.num?(el.value===''?null:+el.value):el.value;if(L){(d[k]=d[k]||{})[L]=v}else d[k]=v}));
    $('#oc_cover')?.addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;try{const b=await new Promise((res,rej)=>{const img=new Image();img.onload=()=>{const W=1280,H=720,c=document.createElement('canvas');c.width=W;c.height=H;const k=Math.max(W/img.width,H/img.height),w=img.width*k,h=img.height*k;c.getContext('2d').drawImage(img,(W-w)/2,(H-h)/2,w,h);c.toBlob(x=>x?res(x):rej(new Error('img')),'image/webp',.85)};img.onerror=()=>rej(new Error('img'));img.src=URL.createObjectURL(f)});
      d.cover=await upFile('ol/covers/'+Date.now()+'.webp',b,'image/webp');render()}catch(x){toast('⚠ '+x.message)}});
    document.querySelectorAll('[data-oll]').forEach(b=>b.addEventListener('click',()=>olLessonModal(+b.dataset.oll)));
    document.querySelectorAll('[data-olld]').forEach(b=>b.addEventListener('click',()=>{const l=d.lessons[+b.dataset.olld];if(l?.video?.p==='own')(P.olEdit.removed=P.olEdit.removed||[]).push(l.video.path);d.lessons.splice(+b.dataset.olld,1);render()}));
    document.querySelectorAll('[data-olmv]').forEach(b=>b.addEventListener('click',()=>{const i=+b.dataset.olmv,j=i+(+b.dataset.d);[d.lessons[i],d.lessons[j]]=[d.lessons[j],d.lessons[i]];render()}));
  }
};
/* ---------- журнал действий: кто что сделал (данные с сервера) ---------- */
const COLL_L={ru:{students:'Студент',pays:'Оплата',exps:'Расход',incs:'Приход',groups:'Группа',enr:'Запись в группу',grades:'Оценка',att:'Посещаемость',hw:'Домашнее задание',subs:'Сдача задания',users:'Пользователь',courses:'Курс',orders:'Заказ',leads:'Заявка',certs:'Сертификат',shop:'Товар',news:'Новость',jobs:'Вакансия',apps:'Отклик',branches:'Филиал'},
  tj:{students:'Донишҷӯ',pays:'Пардохт',exps:'Хароҷот',incs:'Даромад',groups:'Гурӯҳ',enr:'Сабт ба гурӯҳ',grades:'Баҳо',att:'Ҳозирӣ',hw:'Вазифаи хонагӣ',subs:'Супоридани вазифа',users:'Корбар',courses:'Курс',orders:'Фармоиш',leads:'Ариза',certs:'Сертификат',shop:'Мол',news:'Хабар',jobs:'Ҷойи корӣ',apps:'Аризаи корӣ',branches:'Филиал'}};
function actLabel(a){const d=a.data||{},S=id=>stuName(byId('students',+id));
  switch(a.coll){case 'students':return (d.first||'')+' '+(d.last||'')+(d.code?' · '+d.code:'');
    case 'pays':return money(+d.amount||0)+' · '+S(d.studentId);case 'exps':return t('c_'+d.cat)+' · '+money(+d.amount||0)+(d.note?' · '+d.note:'');
    case 'incs':return t('i_'+d.cat)+' · '+money(+d.amount||0)+(d.note?' · '+d.note:'');case 'grades':return S(d.studentId)+(d.score!=null?' · '+d.score:'');
    case 'att':{const [g,day,sid]=String(a.id).split('|');return S(sid)+' · '+fd(day)+' · '+(byId('groups',+g)?.name||'')+(typeof a.data==='string'?' · '+a.data:'')}
    case 'enr':return S(d.studentId)+' → '+(byId('groups',+d.groupId)?.name||'');case 'subs':return S(d.studentId)+' · '+(byId('hw',+d.hwId)?.title||'');
    case 'orders':return (d.no||'')+' · '+(d.name||'')+' · '+money(+d.sum||0)+(d.status?' · '+t('o_'+d.status):'');case 'leads':return (d.name||'')+' · '+(d.phone||'');
    case 'users':return (d.name||'')+(d.role?' · '+t('r_'+d.role):'');case 'certs':return (d.no||'')+' · '+S(d.studentId);
    default:return d.name&&typeof d.name==='object'?(d.name.ru||''):(d.name||d.title||'')}}
VIEWS.activity=()=>{
  if(!TOK)return head('activity',t('actSub'))+`<div class="empty">${t('actOffline')}</div>`;
  if(!P.act){P.act={rows:[],loading:true,who:'all'};loadAct()}
  const A=P.act,list=A.who==='all'?A.rows:A.rows.filter(r=>String(r.by_user)===A.who),today=A.rows.filter(r=>String(r.at).slice(0,10)===TODAY);
  const per=new Map();today.forEach(r=>per.set(r.by_user,(per.get(r.by_user)||0)+1));
  const who=[...new Set(A.rows.map(r=>String(r.by_user||'')))].filter(Boolean);
  return head('activity',t('actSub'),`<button class="btn" data-act="actReload">↻ ${t('refresh')}</button>`)+
   (per.size?`<div class="cards">${[...per].sort((a,b)=>b[1]-a[1]).slice(0,4).map(([u,n])=>kpi(esc(byId('users',+u)?.name||t('actSys')),n,t('actToday'))).join('')}</div>`:'')+
   `<div class="tools"><select class="gsel" id="actWho" aria-label="${t('actWho')}"><option value="all">${t('actAll')}</option>${who.map(u=>`<option value="${u}" ${A.who===u?'selected':''}>${esc(byId('users',+u)?.name||u)}</option>`).join('')}</select></div>`+
   (A.loading&&!A.rows.length?`<div class="empty">…</div>`:!list.length?`<div class="empty">${t('actNone')}</div>`:
   tbl([t('actWhen'),t('actWho'),'',t('actWhat')],list.map(r=>{const u=byId('users',+r.by_user),dt=new Date(r.at);
     return `<tr>${td(t('actWhen'),`<span class="num">${fd(ds(dt))} ${pad(dt.getHours())}:${pad(dt.getMinutes())}</span>`)}${td(t('actWho'),`<span class="who">${ava(u,'sm')}<b>${esc(u?.name||t('actSys'))}</b></span>`)}${td('',`<span class="bd ${r.act==='del'?'dan':r.act==='add'?'ok':''}">${t('a_'+r.act)}</span>`)}${td(t('actWhat'),`<span class="hint">${esc((COLL_L[lang]||COLL_L.ru)[r.coll]||r.coll)}</span><br>${esc(actLabel(r))}`)}</tr>`})))+
   (A.more?`<div class="fa" style="justify-content:center"><button class="btn" data-act="actMore">${t('actMore')}</button></div>`:'');
};
async function loadAct(before){const A=P.act;A.loading=true;try{const rows=await rpc('sys_activity',{p_token:TOK,p_before:before||null,p_limit:150})||[];A.rows=before?A.rows.concat(rows):rows;A.more=rows.length===150}catch(e){toast('⚠ '+e.message)}finally{A.loading=false;if(location.hash==='#activity')render()}}
ACT.actReload=()=>{P.act=null;render()};
ACT.actMore=()=>{const A=P.act;if(A&&A.rows.length)loadAct(A.rows[A.rows.length-1].hid)};
after.activity=()=>{$('#actWho')?.addEventListener('change',e=>{P.act.who=e.target.value;render()})};
/* ---------- ежедневные копии базы (делает сервер каждую ночь) ---------- */
async function loadSnaps(){try{P.snaps=await rpc('sys_backups_list',{p_token:TOK})||[]}catch(e){P.snaps=[]}P.snapsDone=1;if(location.hash==='#settings')render()}
ACT.snapGet=async btn=>{try{const day=btn.dataset.day,d=await rpc('sys_backup_get',{p_token:TOK,p_day:day});const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(d,null,1)],{type:'application/json'}));a.download='zihn-backup-'+day+'.json';document.body.appendChild(a);a.click();a.remove()}catch(e){toast('⚠ '+e.message)}};
/* ---------- полный архив из базы ---------- */
ACT.archive=async()=>{if(!TOK)return ACT.export();try{toast(t('netSync'));const d=await rpc('sys_export',{p_token:TOK});const blob=new Blob([JSON.stringify(d,null,1)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='zihn-archive-'+TODAY+'.json';document.body.appendChild(a);a.click();a.remove();DB.bak=new Date().toISOString();saveDB();render()}catch(e){toast('⚠ '+e.message)}};
after.leads=()=>{$('#lkf')?.addEventListener('submit',e=>{e.preventDefault();try{localStorage.setItem('zihn-staff-key',$('#lkey').value.trim())}catch(x){}syncLeads(true)})};
ACT.newBranch=btn=>{const ed=btn?.dataset?.id?DB.branches.find(b=>b.id===+btn.dataset.id):null;form((ed?t('edit'):'+ '+t('addBranch')),`<div class="f2">${inp('b1',t('name'),'text',ed?.name||'')}${inp('b2',t('city'),'text',ed?.city||'',false)}${inp('b3',t('address'),'text',ed?.address||'',false)}${inp('b4',t('phone'),'tel',ed?.phone||'',false)}</div>`,()=>{const x={name:fv('b1'),city:fv('b2'),address:fv('b3'),phone:fv('b4')};if(ed)Object.assign(ed,x);else DB.branches.push({id:nid(),...x})})};

/* ================= ПОИСК СВЕРХУ ================= */
function searchStudents(q,all){
  const s=q.trim().toLowerCase(),dg=s.replace(/\D/g,'');if(s.length<2&&dg.length<3)return [];
  const list=all?DB.students:scoped(()=>DB.students.slice());
  return list.filter(x=>(x.first+' '+x.last+' '+(x.patr||'')).toLowerCase().includes(s)||(dg.length>=3&&String(x.phone).replace(/\D/g,'').includes(dg))||(x.code||'').toLowerCase().includes(s)||(byId('users',x.userId)?.login||'').toLowerCase().includes(s)).slice(0,8);
}
const stuLine=x=>{const es=enrOf(x.id),last=es[es.length-1],g=last&&byId('groups',last.groupId);return `${ava(byId('users',x.userId),'sm')}<div class="grt"><b>${esc(stuName(x))} ${idTag(x)}</b><small>${esc(x.phone)} · ${g?esc(g.name+' · '+courseOf(g).name):'—'}${DB.branches.length>1?' · '+esc(brName(x.branchId)):''}</small></div>`};
function bindGbar(){
  const q=$('#gq'),res=$('#gres');if(!q)return;
  q.addEventListener('input',()=>{const r=searchStudents(q.value,isOwner());res.hidden=!q.value.trim();res.innerHTML=r.length?r.map(x=>`<button class="gr" data-stu="${x.id}">${stuLine(x)}${badge(stuStatus(x.id))}</button>`).join(''):`<p class="sub" style="margin:10px">${t('notFound')}</p>`});
  q.addEventListener('keydown',e=>{if(e.key==='Enter'){res.querySelector('.gr')?.click()}if(e.key==='Escape'){q.value='';res.hidden=true}});
  document.addEventListener('click',e=>{if(!e.target.closest('.gsearch'))res.hidden=true},{once:true});
  $('#brSel')?.addEventListener('change',e=>{P.br=e.target.value==='all'?'all':+e.target.value;try{localStorage.setItem('zihn-br',P.br)}catch(x){}render()});
}
document.addEventListener('keydown',e=>{if(e.key==='/'&&!e.target.closest('input,textarea,select')&&$('#gq')){e.preventDefault();$('#gq').focus()}});

/* ================= «+ СТУДЕНТ»: СНАЧАЛА ПОИСК В БАЗЕ ================= */
ACT.addStudent=()=>{
  modal(`<h2>+ ${t('addStudent')}</h2><p class="sub">${t('addFindSub')}</p><div class="gsearch big"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input id="aq" placeholder="${t('gSearch')}" autocomplete="off"></div><div id="ares" class="ares"></div><div class="fa"><button class="btn pri" id="anew">+ ${t('addNew')}</button><button class="btn" data-close>${t('cancel')}</button></div>`);
  const q=$('#aq'),draw=()=>{const r=searchStudents(q.value,true);$('#ares').innerHTML=q.value.trim()?(r.length?r.map(x=>`<div class="ar">${stuLine(x)}<button class="btn sm pri" data-enrx="${x.id}">${t('enrollHere')} →</button></div>`).join(''):`<p class="sub">${t('notFound')}</p>`):''};
  q.addEventListener('input',draw);
  $('#anew').addEventListener('click',()=>{const [first,...rest]=q.value.trim().split(/\s+/);const isPhone=/\d{5,}/.test(q.value);ACT.newStudent(null,isPhone?{phone:q.value.trim()}:{first:first||'',last:rest.join(' ')})});
};
ACT.enrollExisting=sid=>{const s=byId('students',sid);form(t('enroll')+': '+esc(stuName(s)),sel('f1',t('group'),scoped(()=>groupOpts()))+discBlock(),()=>{const gid=+fv('f1');if(!gid)return false;if(DB.enr.some(e=>e.studentId===sid&&e.groupId===gid&&e.status==='active')){$('#mfErr').textContent=t('already');return false}DB.enr.push(withPrices({id:nid(),studentId:sid,groupId:gid,date:TODAY,status:'active'},discVal()));return ()=>ACT.stuCard(sid)});bindDisc('f1')};

/* ================= СООБЩЕНИЯ ПО ШАБЛОНУ ================= */
const fillMsg=(tpl,v)=>String(tpl||'').replace(/\{(\w+)\}/g,(m,k)=>v[k]??m);
const waTo=(phone,text)=>{const d=phoneDigits(phone);return d?`https://wa.me/${d}?text=${encodeURIComponent(text)}`:''};
function msgFor(kind,sid,extra={}){
  const s=byId('students',sid),pu=byId('users',s?.parentUserId),toParent=kind==='absent'||!!pu?.phone&&kind!=='lesson';
  const name=toParent&&pu?pu.name:stuName(s),phone=toParent&&s?.parentPhone?s.parentPhone:s?.phone;
  return {phone,text:fillMsg(DB.tpl.msg[kind],{name,child:stuName(s),...extra})};
}
const msgBtn=(kind,sid,extra,label)=>{const m=msgFor(kind,sid,extra),h=waTo(m.phone,m.text);return h?`<a class="btn sm wa" href="${h}" target="_blank" rel="noopener">${label||t('remind')}</a>`:''};

/* ================= СЕРТИФИКАТЫ ================= */
const minScore=()=>DB.tpl?.minScore??50;
/* ===== Итоговая оценка курса (из 100): проект + активность + ДЗ и квесты + посещаемость; проценты настраиваются ===== */
const WDEF={proj:60,act:15,hw:20,att:5};
const weights=()=>({...WDEF,...(DB.tpl?.weights||{})});
const WK=['proj','act','hw','att'];
const wLabel=k=>({proj:L2('Итоговый проект','Лоиҳаи ниҳоӣ'),act:L2('Активность на уроках','Фаъолнокӣ дар дарс'),hw:L2('Домашние задания и квизы','Вазифаҳо ва квизҳо'),att:L2('Посещаемость','Ҳозиршавӣ')})[k];
const avgOf=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
function questAvg(sid,gid){if(!Array.isArray(P.qr))return null;const g=byId('groups',gid),c=g&&byId('courses',g.courseId),key=c&&(c.site?.key||Object.keys(QKEYS).find(k=>QKEYS[k]===c.id));if(!key)return null;
  const rs=P.qr.filter(r=>r.course===key&&String(r.sid)===String(sid));const total=7;return Math.round(rs.reduce((a,r)=>a+(+r.best||0),0)/total)}
function finalParts(sid,gid){
  const gr=DB.grades.filter(x=>x.studentId===sid&&x.groupId===gid),en=DB.enr.find(e=>e.studentId===sid&&e.groupId===gid);
  const act=avgOf(gr.filter(x=>x.act!=null).map(x=>x.act*2)),hwDay=avgOf(gr.filter(x=>x.hw!=null).map(x=>x.hw*2));
  const subs=avgOf(DB.subs.filter(x=>x.studentId===sid&&x.grade!=null&&byId('hw',x.hwId)?.groupId===gid).map(x=>+x.grade)),qa=questAvg(sid,gid);
  const hwParts=[hwDay,subs,qa].filter(x=>x!=null),hw=avgOf(hwParts),att=attStats(sid,gid).pct,proj=en?.proj??null;
  const P0={proj,act:act==null?null:Math.round(act),hw:hw==null?null:Math.round(hw),att};
  const W=weights();let sw=0,sum=0;for(const k of WK){if(P0[k]==null)continue;sw+=+W[k]||0;sum+=P0[k]*(+W[k]||0)}
  return {...P0,quest:qa,final:proj==null||!sw?null:Math.round(sum/sw)}}
const finalScore=(sid,gid)=>finalParts(sid,gid).final;
const canGrade=()=>['director','manager','admin','teacher'].includes(ME?.role);
function autoCert(e,silent){
  if(DB.certs.some(c=>c.enrId===e.id))return 'had';
  const sc=finalScore(e.studentId,e.groupId);
  if(sc==null){if(!silent)toast(L2('Нет оценки за итоговый проект — поставьте её в «Журнал» → «Итоговая оценка»','Барои лоиҳаи ниҳоӣ баҳо нест — дар «Журнал» → «Баҳои ниҳоӣ» гузоред'));return null}
  if(sc<minScore()){if(!silent)toast(t('certDenied').replace('{s}',sc).replace('{n}',minScore()));return null}
  issueCert(e,sc);if(!silent)toast(t('certGiven'));return true;
}
/* Номер сертификата: ZA-0001, ZA-0002… — по порядку с самого первого, считается сам */
const nextCertNo=()=>'ZA-'+String(DB.certs.reduce((m,c)=>{const x=/^ZA-(\d+)$/.exec(c.no||'');return x?Math.max(m,+x[1]):m},0)+1).padStart(4,'0');
function issueCert(e,sc){
  const g=byId('groups',e.groupId),st=g?.start&&g.start>e.date?g.start:e.date;
  const c={id:nid(),no:nextCertNo(),studentId:e.studentId,enrId:e.id,groupId:e.groupId,courseId:g?.courseId,date:e.endDate||TODAY,score:sc??finalScore(e.studentId,e.groupId),start:st};DB.certs.push(c);return c;
}
/* Шаблон «Zihn AI × Dodoev Academy» (по макету) — основной; подписи настраиваются в «Сертификаты» */
function ensureZda(){const T2=DB.tpl;if(!T2)return;if(!T2.cert.find(x=>x.kind==='zda')){const z={id:nid(),name:'Zihn AI × Dodoev Academy',kind:'zda',score:true};T2.cert.unshift(z);T2.certDefault=z.id}
  if(!T2.signs)T2.signs={head:'Гадоев Манучехр',headT:'Роҳбари Zihn AI',partner:'',partnerT:'Директори Dodoev Academy'}}
function finishEnr(en){en.status='finished';en.endDate=TODAY;autoCert(en,false)}
const certTplFor=c=>{ensureZda();if(c._tpl)return DB.tpl.cert.find(x=>x.id===c._tpl)||DB.tpl.cert[0];const co=byId('courses',c.courseId);return DB.tpl.cert.find(x=>x.id===co?.certTpl)||DB.tpl.cert.find(x=>x.id===DB.tpl.certDefault)||DB.tpl.cert[0]};
function certData(c){const s=byId('students',c.studentId),co=byId('courses',c.courseId)||{name:'—',months:1},d=pd(c.date),g=byId('groups',c.groupId),dd=x=>{const q=pd(x);return pad(q.getDate())+'.'+pad(q.getMonth()+1)+'.'+q.getFullYear()};return {code:s?.code||'',teacher:byId('users',g?.teacherId)?.name||'',start:c.start?dd(c.start):'',end:dd(c.date),name:stuName(s),courseRu:co.name,courseTj:co.site?.nameTj||co.name,months:co.months,no:c.no,date:pad(d.getDate())+'.'+pad(d.getMonth()+1)+'.'+d.getFullYear(),period:c.start?fd(c.start)+' – '+fdy(c.date):fdy(c.date),score:c.score}}
function certHTML(c,withScore){
  const tp=certTplFor(c),x=certData(c);
  if(tp.kind==='image'){
    const f=tp.fields||{},span=(k,v)=>f[k]&&f[k].on!==false?`<span style="left:${f[k].x}%;top:${f[k].y}%;font-size:${f[k].size}cqw;color:${esc(f[k].color||'#111')}">${esc(v)}</span>`:'';
    return `<div class="cert img" style="background-image:url('${tp.bg}')">${span('name',x.name)}${span('course',x.courseTj+' · '+x.courseRu)}${withScore?span('score',x.score+'/100'):''}${span('date',x.date)}${span('no','№ '+x.no)}</div>`;
  }
  if(tp.kind==='zda'){const S=DB.tpl.signs||{},u='../assets/cert/',cor=k=>`<i class="zc ${k}"><b></b></i>`,sg=(n,r)=>`<div class="zs"><i></i><b>${esc(n||'')}</b><span>${esc(r)}</span></div>`;
    return `<div class="cert zda"><div class="zp">${cor('tl')}${cor('tr')}${cor('bl')}${cor('br')}
     <div class="zlogos"><img src="${u}zihn-logo.webp" alt="Zihn AI"><span class="zx"><i></i>×<i></i></span><img src="${u}dodoev-logo.webp" alt="Dodoev Academy"></div>
     <div class="zt">СЕРТИФИКАТ</div><div class="zst">ДАР БОРАИ ХАТМИ КУРС</div>
     <div class="zi">Ин сертификат тасдиқ мекунад, ки</div><div class="zn">${esc(x.name)}</div><div class="zl"></div>
     <div class="zx2">курси <b>«${esc(x.courseTj)}»</b>-ро дар маркази зеҳни сунъии <b>Zihn AI</b> дар ҳамкорӣ бо <b>Dodoev Academy</b> бомуваффақият хатм намуд.</div>
     <div class="zm">${x.start?`<span>Давраи таҳсил: <b>${x.start} — ${x.end}</b></span>`:''}${withScore&&x.score!=null?`<span>Холи умумӣ: <b>${x.score} / 100</b></span>`:''}</div>
     <div class="zf"><div class="zmeta"><div>Сана: <b>${x.date}</b></div><div>Рақами қайд: <b>${esc(x.no)}</b></div>${x.code?`<div>ID: <b>${esc(x.code)}</b></div>`:''}</div>${sg(S.head,S.headT||'Роҳбари Zihn AI')}${sg(x.teacher,'Омӯзгор')}${sg(S.partner,S.partnerT||'Директори Dodoev Academy')}</div>
    </div></div>`}
  const mt=x.months===1?'1 моҳ · 1 месяц':x.months+' моҳ · '+x.months+(x.months<5?' месяца':' месяцев');
  return `<div class="cert bi"><div class="cfr"><div class="ccorner a"></div><div class="ccorner b"></div>
   <div class="ctop"><div class="clogo">Zihn<sup>ai</sup></div><div class="cno">№ ${esc(x.no)}</div></div>
   <div class="cttl">СЕРТИФИКАТ</div><div class="csub">Ин сертификат тасдиқ мекунад, ки · Настоящим подтверждается, что</div>
   <div class="cname">${esc(x.name)}</div>
   <div class="ctext">курси «${esc(x.courseTj)}»-ро бомуваффақият хатм кард<span>успешно окончил(а) курс «${esc(x.courseRu)}»</span></div>
   <div class="cmeta"><div><b>${mt}</b><span>Давомнокӣ · Длительность</span></div><div><b>${esc(x.period)}</b><span>Давраи таҳсил · Период обучения</span></div>${withScore?`<div><b>${x.score}/100</b><span>Хол · Итоговый балл</span></div>`:''}</div>
   <div class="cfoot"><div class="csign"><i></i>Роҳбари марказ · Руководитель центра</div><div class="cseal"><b>Zihn AI</b><span>INTELLIGENCE · EDUCATION · TECHNOLOGY</span></div><div class="csign r"><i></i>${x.date}<br>Сана · Дата</div></div>
  </div></div>`;
}
function printCert(id,withScore){
  const c=byId('certs',id);let pa=$('#printArea');if(!pa){pa=document.createElement('div');pa.id='printArea';document.body.appendChild(pa)}
  pa.innerHTML=certHTML(c,withScore);document.body.classList.add('pcert');const old=document.title;document.title=c.no+' '+certData(c).name;
  /* ждём логотипы и шрифты, чтобы на печати всё было на месте */
  Promise.all([...pa.querySelectorAll('img')].map(i=>i.decode().catch(()=>{})).concat(document.fonts?document.fonts.ready:[])).then(()=>setTimeout(()=>{try{window.print()}catch(e){toast(rt('pdfHint'))}setTimeout(()=>{document.body.classList.remove('pcert');document.title=old},600)},150));
}
ACT.certView=btn=>{const c=byId('certs',+btn.dataset.id);let ws=c.showScore??certTplFor(c).score??true;
  const draw=()=>{$('#cprev').innerHTML=certHTML(c,ws);document.querySelectorAll('[data-cs]').forEach(b=>b.classList.toggle('on',(b.dataset.cs==='1')===ws))};
  modal(`<h2>${esc(certData(c).name)} · ${esc(c.no)}</h2><div class="chips" style="margin:8px 0 12px"><button class="chip" data-cs="1">${t('withScore')}</button><button class="chip" data-cs="0">${t('noScore')}</button></div><div id="cprev" class="cprev"></div><div class="fa"><button class="btn pri" id="cprint">🖨 ${t('print')} / PDF</button>${isDir()||ME.role==='manager'?`<button class="btn" id="cedit">✎ ${t('edit')}</button>`:''}${isDir()?`<button class="btn dan" data-del="certs:${c.id}">${t('del')}</button>`:''}</div>`);
  $('#cedit')?.addEventListener('click',()=>form('✎ '+c.no,`<div class="f2">${inp('ce1',L2('Начало курса','Оғози курс'),'date',c.start||'',false)}${inp('ce2',L2('Окончание курса','Анҷоми курс'),'date',c.date)}${inp('ce3',L2('Общий балл (из 100)','Холи умумӣ (аз 100)'),'number',c.score??'',false,'min="0" max="100"')}</div><p class="hint">${L2('Обычно всё заполняется само из журнала и группы. Меняйте, только если нужно исправить.','Одатан ҳама чиз худкор аз журнал ва гурӯҳ пур мешавад.')}</p>`,()=>{c.start=fv('ce1')||null;c.date=fv('ce2')||c.date;c.score=fv('ce3')===''?c.score:Math.max(0,Math.min(100,+fv('ce3')))}));
  draw();$('#ovB').addEventListener('click',e=>{const b=e.target.closest('[data-cs]');if(b){ws=b.dataset.cs==='1';c.showScore=ws;saveDB();draw()}});
  $('#cprint').addEventListener('click',()=>printCert(c.id,ws));
};
VIEWS.certs=()=>{ensureZda();
  const tab=P.cert||'given',q=(P.cq||'').toLowerCase();
  const given=DB.certs.slice().sort((a,b)=>b.date.localeCompare(a.date)).filter(c=>!q||stuName(byId('students',c.studentId)).toLowerCase().includes(q)||c.no.toLowerCase().includes(q));
  const denied=DB.enr.filter(e=>e.status==='finished'&&!DB.certs.some(c=>c.enrId===e.id));
  return head('certs',t('certsSub').replace('{n}',minScore()),isDir()||ME.role==='manager'?`<button class="btn sm" data-act="certSigns">✍ ${L2('Подписи на сертификате','Имзоҳо дар сертификат')}</button>`:'')+
  `<div class="tools"><div class="chips">${[['given',t('issued')+' · '+DB.certs.length],['no',t('notIssued')+' · '+denied.length]].map(([k,l])=>`<button class="chip ${tab===k?'on':''}" data-certtab="${k}">${l}</button>`).join('')}</div>${tab==='given'?`<input id="cq" placeholder="${t('gSearch')}" value="${esc(P.cq||'')}">`:''}</div>`+
  (tab==='given'?tbl([t('certNo'),t('fullName'),t('course'),t('group'),{l:t('grade'),r:1},t('date'),''],given.map(c=>`<tr>${td(t('certNo'),`<span class="num">${esc(c.no)}</span>`)}${td(t('fullName'),`<b>${esc(stuName(byId('students',c.studentId)))}</b>`)}${td(t('course'),esc(byId('courses',c.courseId)?.name||'—'))}${td(t('group'),esc(byId('groups',c.groupId)?.name||'—'))}${td(t('grade'),`<b style="color:${gcol(c.score)}">${c.score}</b>`,1)}${td(t('date'),fdy(c.date))}${td('',`<button class="btn sm pri" data-act="certView" data-id="${c.id}">${t('print')}</button>`,1)}</tr>`))
   :tbl([t('fullName'),t('course'),{l:t('grade'),r:1},t('date'),''],denied.map(e=>{const sc=finalScore(e.studentId,e.groupId);return `<tr>${td(t('fullName'),`<b>${esc(stuName(byId('students',e.studentId)))}</b>`)}${td(t('course'),esc(courseOf(byId('groups',e.groupId)).name))}${td(t('grade'),`<b style="color:${sc==null?'inherit':gcol(sc)}">${sc??'—'}</b>`,1)}${td(t('date'),fdy(e.endDate))}${td('',isDir()?`<button class="btn sm" data-certforce="${e.id}">${t('giveAnyway')}</button>`:'',1)}</tr>`})));
};
after.mygrades=()=>{if(ONLINE&&TOK&&P.qr===undefined)questLoad()};
after.certs=()=>{if(ONLINE&&TOK&&P.qr===undefined)questLoad();const q=$('#cq');if(q)q.addEventListener('input',()=>{P.cq=q.value;const p=q.selectionStart;render();const n=$('#cq');n.focus();n.setSelectionRange(p,p)})};
/* Розыгрыш на дне открытия: записать того, кто написал в Instagram, WhatsApp или позвонил. Номер — из общей нумерации (сайт, бот, приложение). */
ACT.opTicket=()=>{form('🎟 '+L2('Участник розыгрыша · день открытия','Иштирокчии қуръакашӣ · рӯзи кушодашавӣ'),`<div class="f2">${inp('ot1',t('fullName'),'text','',true,'maxlength="80"')}${inp('ot2',t('phone'),'tel','',true,'placeholder="+992"')}${sel('ot3',L2('Откуда написал','Аз куҷо навишт'),[['instagram','Instagram Direct'],['whatsapp','WhatsApp'],['staff',L2('Звонок / пришёл сам','Занг / худаш омад')]].map(([v,l])=>`<option value="${v}">${l}</option>`).join(''))}${sel('ot4',L2('Сколько придёт','Чанд нафар меояд'),[1,2,3,4,5].map(n=>`<option value="${n}">${n}</option>`).join(''))}</div><p class="hint">${L2('Номер выдаётся по общему порядку вместе с сайтом, ботом и приложением. Если телефон уже записан — покажет его прежний номер.','Рақам бо тартиби умумӣ бо сайт, бот ва барнома дода мешавад.')}</p><label class="igchk" style="display:flex;gap:12px;align-items:flex-start;margin-top:14px;padding:12px 14px;border:1.5px solid var(--line);border-radius:14px;cursor:pointer"><input type="checkbox" id="ot5" style="width:20px;height:20px;margin-top:2px;accent-color:var(--lime)"><span><b>📸 ${L2('Подписан(а) на Instagram','Ба Instagram обуна шудааст')}</b><br><span class="sub" style="margin:0">@zihn_ai · @zihn_education — ${L2('участвует в розыгрыше 2 тетрадей Zihn и во всех остальных','дар қуръаи 2 дафтари Zihn ва ҳамаи дигар иштирок мекунад')}</span></span></label><div id="ot6w" style="display:none;margin-top:10px">${inp('ot6','Instagram','text','',false,'placeholder="@username" autocapitalize="none" maxlength="40"')}</div>`,()=>{
  const name=fv('ot1'),phone=fv('ot2');if(phone.replace(/\D/g,'').length<9){$('#mfErr').textContent=L2('Напишите номер полностью','Рақамро пурра нависед');return false}
  rpc('app_register',{p_kind:'opening',p_name:name,p_phone:phone,p_guests:+fv('ot4'),p_lang:lang,p_source:fv('ot3'),p_note:'Записал(а): '+(ME.name||''),p_insta:!!$('#ot5')?.checked,p_insta_user:$('#ot5')?.checked&&fv('ot6')?fv('ot6'):null}).then(j=>{
    if(!j||j.ok===false){toast('⚠ '+L2('Регистрация закрыта','Сабт баста шуд'));return}
    const n=String(j.ticket).padStart(3,'0'),msg=L2(`Здравствуйте, ${name}! Вы зарегистрированы на день открытия Zihn AI. Ваш номер участника розыгрыша: № ${n}. Сохраните его и покажите на празднике. Дату и место сообщим в Instagram @zihn_ai.`,`Салом, ${name}! Шумо ба рӯзи кушодашавии Zihn AI сабт шудед. Рақами иштирокчии шумо: № ${n}. Онро нигоҳ доред ва дар ҷашн нишон диҳед.`);
    modal(`<h2>🎟 № ${n}</h2><p class="sub">${esc(name)} · ${esc(phone)}${j.again?' · '+L2('уже был записан','аллакай сабт буд'):''}</p><p class="hint" style="margin-top:12px">${L2('Отправьте ему этот текст:','Ин матнро ба ӯ фиристед:')}</p><textarea rows="5" readonly id="otm">${esc(msg)}</textarea><div class="fa"><button class="btn pri" id="otc">${L2('Скопировать','Нусха')}</button><a class="btn" target="_blank" rel="noopener" href="https://wa.me/${phone.replace(/\D/g,'')}?text=${encodeURIComponent(msg)}">WhatsApp</a></div>`);
    $('#otc').addEventListener('click',()=>{navigator.clipboard?.writeText(msg).then(()=>toast('✓'))});setTimeout(()=>syncLeads(false),800);
  }).catch(e=>toast('⚠ '+e.message));
})};
{const _ot=ACT.opTicket;ACT.opTicket=(...a)=>{_ot(...a);const c=$('#ot5');c&&c.addEventListener('change',()=>{$('#ot6w').style.display=c.checked?'block':'none';c.closest('label').style.borderColor=c.checked?'var(--lime)':'';if(c.checked)$('#ot6')?.focus()})}}
/* ===== правка заявки по её виду: у «Дня открытия» и «Пробного урока» — свои поля; изменения уходят в саму заявку (её видят барабан и бот) ===== */
async function leadPush(ed,patch){if(!ed?.remoteId||!ONLINE||!TOK)return;try{const r=await rpc('sys_lead_update',{p_token:TOK,p_id:ed.remoteId,p_patch:patch});if(r&&r.ok===false)toast('⚠ '+(r.error==='dup'?L2('Этот номер телефона уже записан на открытие','Ин рақам аллакай сабт шудааст'):r.error==='phone'?L2('Проверьте номер телефона','Рақамро санҷед'):L2('Заявка не найдена на сервере','Ариза дар сервер ёфт нашуд')))}catch(e){toast('⚠ '+e.message)}}
async function leadEditEvent(ed,ev){
  let R=null;if(ed.remoteId&&ONLINE&&TOK){try{R=await rpc('sys_lead_get',{p_token:TOK,p_id:ed.remoteId})}catch(e){}}
  const cur={name:R?.name||ed.name||'',phone:R?.phone||ed.phone||'',guests:+(R?.guests||ed.guests||((ed.note||'').match(/гостей:\s*(\d+)/)||[])[1]||1),insta:R?R.insta:!!ed.insta,instaUser:R?.instaUser||ed.instaUser||'',
    course:R?.course??(byId('courses',ed.courseId)?.name||''),who:R?.who==='Ребёнок'?'child':'self',note:R?.note??ed.note??''};
  const tk=R?.ticket??ed.ticket, isOp=ev==='opening';
  const cOpts=`<option value="">${isOp?L2('— пока не знает —','— ҳоло намедонад —'):'—'}</option>`+DB.courses.map(c=>`<option value="${esc(c.name)}" ${c.name===cur.course?'selected':''}>${esc(c.name)}</option>`).join('');
  const head=isOp?`🎉 ${L2('День открытия','Рӯзи кушодашавӣ')}${tk?` · <span class="num" style="color:var(--lime)">№ ${String(tk).padStart(3,'0')}</span>`:''}`:`🎓 ${L2('Пробный урок','Дарси озмоишӣ')}`;
  form('✎ '+head,`<p class="sub" style="margin-top:-4px">${isOp?L2('Номер участника не меняется. Изменения сразу видны в барабане.','Рақами иштирокчӣ тағйир намеёбад. Тағйирот фавран дар барабан дида мешавад.'):L2('Заявка на бесплатный первый урок','Ариза ба дарси якуми ройгон')}</p>
   <div class="f2">${inp('le1',t('fullName'),'text',cur.name,true,'maxlength="80"')}${inp('le2',t('phone'),'tel',cur.phone,true,'placeholder="+992"')}
   ${isOp?sel('le3',L2('Сколько придёт','Чанд нафар меояд'),[1,2,3,4,5,6,7,8,9,10].map(n=>`<option value="${n}" ${n===cur.guests?'selected':''}>${n}</option>`).join('')):sel('le4',L2('Кто будет учиться','Кӣ мехонад'),[['self',L2('Сам(а)','Худам')],['child',L2('Ребёнок','Фарзанд')]].map(([v,l])=>`<option value="${v}" ${v===cur.who?'selected':''}>${l}</option>`).join(''))}
   ${sel('le5',isOp?L2('Какой курс интересен','Кадом курс шавқовар аст'):t('course'),cOpts)}</div>
   ${isOp?`<label style="display:flex;gap:12px;align-items:flex-start;margin-top:14px;padding:12px 14px;border:1.5px solid ${cur.insta?'var(--lime)':'var(--line)'};border-radius:14px;cursor:pointer" id="le6l"><input type="checkbox" id="le6" ${cur.insta?'checked':''} style="width:20px;height:20px;margin-top:2px;accent-color:var(--lime)"><span><b>📸 ${L2('Подписан(а) на Instagram','Ба Instagram обуна шудааст')}</b><br><span class="sub" style="margin:0">@zihn_ai · @zihn_education — ${L2('бонус: розыгрыш 2 тетрадей Zihn','бонус: қуръаи 2 дафтари Zihn')}</span></span></label><div id="le7w" style="margin-top:10px;${cur.insta?'':'display:none'}">${inp('le7','Instagram','text',cur.instaUser?'@'+cur.instaUser:'',false,'placeholder="@username" autocapitalize="none" maxlength="40"')}</div>`:''}
   <div style="margin-top:12px"><label for="le8">${t('note')}</label><textarea id="le8" rows="3" maxlength="600">${esc(cur.note)}</textarea></div>`,()=>{
    const name=fv('le1'),phone=fv('le2');if(name.length<2){$('#mfErr').textContent=L2('Напишите имя','Номро нависед');return false}if(phone.replace(/\D/g,'').length<9){$('#mfErr').textContent=L2('Напишите номер полностью','Рақамро пурра нависед');return false}
    const patch={name,phone,course:fv('le5'),note:fv('le8')};
    if(isOp){const g=+fv('le3'),ig=$('#le6').checked,igu=ig?fv('le7'):'';patch.guests=g;patch.insta=ig;patch.instaUser=igu;
      let n=patch.note.replace(/гостей:\s*\d+/,'гостей: '+g).replace(/\s*·\s*📸 Подписан на Instagram(\s*@\S+)?/,'');if(ig)n=n.replace(/(гостей:\s*\d+)/,`$1 · 📸 Подписан на Instagram${igu?' @'+igu.replace(/^@/,''):''}`);patch.note=n;
      Object.assign(ed,{guests:g,insta:ig||null,instaUser:ig?igu.replace(/^@/,''):null})}
    else patch.who=fv('le4');
    const c=DB.courses.find(x=>x.name===patch.course);Object.assign(ed,{name,phone,note:patch.note,courseId:c?c.id:(isOp?null:ed.courseId)});
    leadPush(ed,patch).then(()=>{if(isOp)setTimeout(()=>syncLeads&&syncLeads(false),600)});
  });
  const c=$('#le6');c&&c.addEventListener('change',()=>{$('#le7w').style.display=c.checked?'block':'none';$('#le6l').style.borderColor=c.checked?'var(--lime)':'var(--line)';if(c.checked)$('#le7')?.focus()});
}
ACT.exportPeople=exportPeople;
ACT.weightsSet=()=>{const W=weights();form('⚖️ '+L2('Проценты итоговой оценки','Фоизҳои баҳои ниҳоӣ'),`<div class="f2">${WK.map(k=>inp('w_'+k,wLabel(k)+', %','number',W[k],true,'min="0" max="100" inputmode="numeric"')).join('')}</div><p class="hint" id="wsum">${L2('Сумма должна быть 100%','Ҷамъ бояд 100% бошад')}</p>`,()=>{
  const n={};for(const k of WK)n[k]=Math.max(0,Math.min(100,Math.round(+fv('w_'+k)||0)));const sum=WK.reduce((a,k)=>a+n[k],0);
  if(sum!==100){toast(L2('Сумма сейчас ','Ҷамъ ҳоло ')+sum+'% — '+L2('нужно 100%','100% лозим'));return false}DB.tpl.weights=n})};
ACT.msgSend=msgSend;ACT.msgAI=msgAI;ACT.aiKeySave=()=>aiKeySave(false);ACT.aiKeyDel=()=>aiKeySave(true);
ACT.certSigns=()=>{ensureZda();const S=DB.tpl.signs;form('✍ '+L2('Подписи на сертификате','Имзоҳо дар сертификат'),`<div class="f2">${inp('sg1',L2('Руководитель Zihn AI — имя','Роҳбари Zihn AI — ном'),'text',S.head||'',false)}${inp('sg2',L2('Подпись под ним','Вазифа'),'text',S.headT||'',false)}${inp('sg3',L2('Директор Dodoev Academy — имя','Директори Dodoev Academy — ном'),'text',S.partner||'',false)}${inp('sg4',L2('Подпись под ним','Вазифа'),'text',S.partnerT||'',false)}</div><p class="hint">${L2('Имя учителя ставится само — из группы студента. Пустое имя — останется линия для подписи от руки.','Номи омӯзгор худкор аз гурӯҳ гузошта мешавад.')}</p>`,()=>{Object.assign(S,{head:fv('sg1'),headT:fv('sg2'),partner:fv('sg3'),partnerT:fv('sg4')})})};
ACT.finishGroup=btn=>{const gid=+btn.dataset.id;modal(`<h2>${t('finishGroup')}</h2><p class="sub">${t('finishGroupQ').replace('{n}',minScore())}</p><div class="fa"><button class="btn pri" id="fgy">✓ ${t('finishGroup')}</button><button class="btn" data-close>${t('cancel')}</button></div>`);
  $('#fgy').addEventListener('click',()=>{let ok=0,no=0;groupEnr(gid).filter(e=>e.status==='active').forEach(e=>{e.status='finished';e.endDate=TODAY;autoCert(e,true)?ok++:no++});saveDB();closeM();render();toast(`✓ ${t('certGiven')}: ${ok} · ${t('notIssued')}: ${no}`)})};

/* ================= ШАБЛОНЫ ================= */
VIEWS.templates=()=>{
  const tab=P.tt||'sched',T2=DB.tpl;
  const tabs=`<div class="chips" style="margin-bottom:14px">${['sched','hw','msg','cert'].map(k=>`<button class="chip ${tab===k?'on':''}" data-tt="${k}">${t('t_'+k)}</button>`).join('')}</div>`;
  let body='';
  if(tab==='sched')body=`<div class="top" style="margin:0 0 10px"><p>${t('t_sched')}</p><button class="btn pri" data-act="tplSched">+ ${t('addTpl')}</button></div>`+tbl([t('tplName'),t('days'),t('time'),''],T2.sched.map(x=>`<tr>${td(t('tplName'),`<b>${esc(x.name)}</b>`)}${td(t('days'),x.days.map(d=>WD[lang][d]).join(', '))}${td(t('time'),`<span class="num">${esc(x.time)}</span>`)}${td('',editBtns(`data-act="tplSched" data-id="${x.id}"`,`data-deltpl="sched:${x.id}"`),1)}</tr>`));
  if(tab==='hw')body=`<div class="top" style="margin:0 0 10px"><p>${t('t_hw')}</p><button class="btn pri" data-act="tplHw">+ ${t('addTpl')}</button></div>`+tbl([t('course'),t('title'),t('due'),''],T2.hw.map(x=>`<tr>${td(t('course'),esc(byId('courses',x.courseId)?.name||'—'))}${td(t('title'),`<b>${esc(x.title)}</b><br><span class="hint">${esc(x.desc)}</span>`)}${td(t('due'),'+'+(x.days||5))}${td('',editBtns(`data-act="tplHw" data-id="${x.id}"`,`data-deltpl="hw:${x.id}"`),1)}</tr>`));
  if(tab==='msg')body=`<form id="msgf">${['pay','lesson','absent'].map(k=>`<div class="panel" style="margin-bottom:12px"><h3>${t('m_'+k)}</h3><p class="hint">${t('vars')}: {name} {child} {course} {sum} {date} {time}</p><textarea id="m_${k}" rows="8">${esc(T2.msg[k])}</textarea></div>`).join('')}<div class="fa"><button class="btn pri">${t('save')}</button></div></form>`;
  if(tab==='cert')body=`<div class="top" style="margin:0 0 10px"><div><p>${t('t_cert')}</p></div><button class="btn pri" data-act="tplCert">+ ${t('tplImage')}</button></div>
    <div class="panel" style="margin-bottom:12px"><form id="minf" class="tools" style="margin:0;align-items:end"><label style="margin:0;flex:1 1 220px">${t('minScore')}<input id="mins" type="number" min="0" max="100" value="${minScore()}"></label><button class="btn pri">${t('save')}</button></form></div>
    <div class="gcards">${T2.cert.map(x=>`<div class="panel"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><b>${esc(x.name)}</b>${x.id===T2.certDefault?`<span class="bd ok">${t('isDefault')}</span>`:`<button class="btn sm" data-certdef="${x.id}">${t('setDefault')}</button>`}</div><div class="cprev sm" style="margin:12px 0">${certHTML({id:0,no:'ZIHN-2026-0001',studentId:DB.students[0]?.id,courseId:DB.courses[0]?.id,groupId:null,date:TODAY,start:addD(TODAY,-30),score:87,_tpl:x.id},true)}</div><p class="hint">${x.kind==='builtin'?t('tplBuiltin'):t('tplImage')}</p>${x.kind==='image'?editBtns(`data-act="tplCert" data-id="${x.id}"`,`data-deltpl="cert:${x.id}"`):''}</div>`).join('')}</div>`;
  return head('templates',t('tplSub'))+tabs+body;
};
/* предпросмотр конкретного шаблона */
const _certTplFor=certTplFor;
after.templates=()=>{
  $('#msgf')?.addEventListener('submit',e=>{e.preventDefault();['pay','lesson','absent'].forEach(k=>DB.tpl.msg[k]=$('#m_'+k).value);saveDB();toast(t('saved'))});
  $('#minf')?.addEventListener('submit',e=>{e.preventDefault();DB.tpl.minScore=Math.max(0,Math.min(100,+$('#mins').value||50));saveDB();toast(t('saved'));render()});
};
ACT.tplSched=btn=>{const ed=btn?.dataset?.id?DB.tpl.sched.find(x=>x.id===+btn.dataset.id):null;form((ed?t('edit'):'+ '+t('addTpl')),`${inp('s1',t('tplName'),'text',ed?.name||'',true,'placeholder="Пн · Ср · Пт · 14:00"')}${inp('s2',t('time'),'time',ed?.time||'14:00')}<label>${t('days')}</label><div class="chips" id="sdays">${[1,2,3,4,5,6,0].map(d=>`<button type="button" class="chip ${ed?.days.includes(d)?'on':''}" data-gd="${d}">${WD[lang][d]}</button>`).join('')}</div>`,()=>{const days=[...document.querySelectorAll('#sdays .chip.on')].map(b=>+b.dataset.gd);if(!days.length)return false;const x={name:fv('s1'),time:fv('s2'),days};if(ed)Object.assign(ed,x);else DB.tpl.sched.push({id:nid(),...x})});$('#sdays').addEventListener('click',e=>{const b=e.target.closest('[data-gd]');if(b)b.classList.toggle('on')})};
ACT.tplHw=btn=>{const ed=btn?.dataset?.id?DB.tpl.hw.find(x=>x.id===+btn.dataset.id):null;form((ed?t('edit'):'+ '+t('addTpl')),`${sel('w0',t('course'),DB.courses.map(c=>`<option value="${c.id}" ${c.id===ed?.courseId?'selected':''}>${esc(c.name)}</option>`).join(''))}${inp('w1',t('title'),'text',ed?.title||'')}<label for="w2">${t('desc')}</label><textarea id="w2">${esc(ed?.desc||'')}</textarea>${inp('w3',t('due')+' (+дней)','number',ed?.days||5,true,'min="1" max="60"')}`,()=>{const x={courseId:+fv('w0'),title:fv('w1'),desc:fv('w2'),days:+fv('w3')||5};if(ed)Object.assign(ed,x);else DB.tpl.hw.push({id:nid(),...x})})};
const toDataURL=(file,max,q=.86,type='image/webp')=>new Promise((res,rej)=>{const img=new Image();img.onload=()=>{const k=Math.min(1,max/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);res(c.toDataURL(type,q))};img.onerror=rej;img.src=URL.createObjectURL(file)});
ACT.tplCert=btn=>{
  const ed=btn?.dataset?.id?DB.tpl.cert.find(x=>x.id===+btn.dataset.id):null;
  const F=JSON.parse(JSON.stringify(ed?.fields||{name:{x:50,y:46,size:4.2,color:'#0f4a33'},course:{x:50,y:58,size:2.2,color:'#222222'},score:{x:50,y:66,size:1.8,color:'#222222'},date:{x:22,y:86,size:1.4,color:'#222222'},no:{x:78,y:86,size:1.3,color:'#555555'}}));let bg=ed?.bg||'';
  const row=k=>`<tr><td><b>${t('f_'+k)}</b></td>${['x','y','size'].map(p=>`<td><input class="gin" type="number" step="${p==='size'?0.1:1}" data-cf="${k}:${p}" value="${F[k][p]}"></td>`).join('')}<td><input type="color" data-cf="${k}:color" value="${F[k].color}" style="width:52px;padding:2px"></td></tr>`;
  modal(`<h2>${ed?t('edit'):'+ '+t('tplImage')}</h2>${inp('ct1',t('tplName'),'text',ed?.name||'')}<label class="chk"><input type="checkbox" id="ct2" ${ed?.score!==false?'checked':''}> ${t('withScore')}</label>
   <label for="ctimg">${t('bgImg')}</label><input type="file" id="ctimg" accept="image/*">
   <h3 style="margin:14px 0 6px">${t('fields')}</h3><div class="tw"><table><thead><tr><th></th><th>${t('posX')}</th><th>${t('posY')}</th><th>${t('fsize')}</th><th>${t('fcolor')}</th></tr></thead><tbody>${['name','course','score','date','no'].map(row).join('')}</tbody></table></div>
   <h3 style="margin:14px 0 6px">${t('preview')}</h3><div class="cprev" id="ctprev"></div>
   <div class="fa"><button class="btn pri" id="ctsave">${t('save')}</button><button class="btn" data-close>${t('cancel')}</button></div>`);
  const draw=()=>{const tmp={id:-1,kind:'image',bg,fields:F};const old=DB.tpl.cert;DB.tpl.cert=[tmp,...old];const sav=DB.tpl.certDefault;DB.tpl.certDefault=-1;$('#ctprev').innerHTML=bg?certHTML({id:0,no:'ZIHN-2026-0001',studentId:DB.students[0]?.id,courseId:null,date:TODAY,score:87},$('#ct2').checked):`<p class="sub" style="padding:20px">${t('bgImg')}</p>`;DB.tpl.cert=old;DB.tpl.certDefault=sav};
  $('#ovB').addEventListener('input',e=>{const c=e.target.dataset.cf;if(c){const [k,p]=c.split(':');F[k][p]=p==='color'?e.target.value:+e.target.value;draw()}});
  $('#ct2').addEventListener('change',draw);
  $('#ctimg').addEventListener('change',async e=>{const f=e.target.files[0];if(f){bg=await toDataURL(f,2200,.9,'image/jpeg');draw()}});
  $('#ctsave').addEventListener('click',()=>{if(!bg||!fv('ct1')){toast(t('bgImg'));return}const x={name:fv('ct1'),kind:'image',bg,fields:F,score:$('#ct2').checked};if(ed)Object.assign(ed,x);else DB.tpl.cert.push({id:nid(),...x});saveDB();closeM();render();toast(t('saved'))});
  draw();
};

/* ================= САЙТ: КУРСЫ, МАГАЗИН, НОВОСТИ ================= */
const ownerKey=()=>{try{return localStorage.getItem('zihn-owner-key')||''}catch(e){return ''}};
const imgSrc=p=>!p?'':/^data:/.test(p)?p:'../'+p;
function siteContent(){
  return {v:1,updated:new Date().toISOString(),
   courses:DB.courses.map(c=>({id:c.id,name:c.name,cat:c.cat,months:c.months,promo:!!(c.site?.promo&&c.firstPrice&&c.firstPrice<c.price),...c.site})),
   shop:DB.shop,news:DB.news.map(n=>({...n})),jobs:DB.jobs.map(n=>({...n}))};
}
async function publishSite(){
  if(!ONLINE){toast(t('pubOff'));return}
  if(!TOK&&!ownerKey()){toast(t('ownerKey')+'?');location.hash='settings';return}
  try{const ok=TOK?(await rpc('sys_publish',{p_token:TOK,p_data:siteContent()}))===true:(await rpc('save_site_content',{p_key:ownerKey(),p_data:siteContent()}))===true;if(!ok)throw new Error('key');DB.published=new Date().toISOString();saveDB();toast('✓ '+t('published'));render()}
  catch(e){toast('⚠ '+(e.message==='key'?t('ownerKey'):e.message))}
}
const ICON_LIST=['tee','hood','cap','cup','bottle','pen','stick','books'];
VIEWS.content=()=>{
  const tab=P.ct||'courses';
  const pub=`<div class="pubbar"><div><b>${DB.published?t('published')+': '+new Date(DB.published).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):t('pubNever')}</b>${ONLINE?'':`<span class="hint">${t('pubOff')}</span>`}</div><button class="btn pri" data-act="publish">⇪ ${t('publish')}</button></div>`;
  const tabs=`<div class="chips" style="margin-bottom:12px">${[['courses',t('s_courses')],['shop',t('s_shop')],['news',t('news')],['jobs',t('jobs')],['apps',t('apps')+' · '+DB.apps.length],['library',L2('Библиотека','Китобхона')+' · '+DB.library.length],['moments',L2('Работы студентов','Корҳои донишҷӯён')+' · '+DB.moments.length],['reviews',L2('Отзывы','Фикрҳо')],['coupons',L2('Купоны','Купонҳо')],['appset','⚙ '+L2('Приложение и бот','Барнома ва бот')]].map(([k,l])=>`<button class="chip ${tab===k?'on':''}" data-ct="${k}">${l}</button>`).join('')}</div>`;
  let body='';
  if(tab==='courses')body=`<div class="gcards">${DB.courses.map(c=>{const s=c.site||{};return `<div class="panel"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><h2 style="border-left:4px solid ${esc(c.col)};padding-left:10px">${esc(c.name)}</h2><span class="bd ${s.show?'ok':''}">${s.show?t('onSite'):t('hidden')}</span></div><p class="sub" style="margin:8px 0">${esc(s.desc?.ru||'—')}</p><p class="hint">${c.months} ${t('months').toLowerCase()} · ${(s.days||[]).map(d=>WD[lang][d]).join(', ')} · ${s.len||75} мин · ${(s.prog?.ru||[]).length} ${t('lesson').toLowerCase()}</p><div class="fa"><button class="btn pri" data-act="siteCourse" data-id="${c.id}">✎ ${t('siteEdit')}</button><button class="btn" data-act="newCourse" data-id="${c.id}">${t('price')}</button></div></div>`}).join('')}</div>`;
  if(tab==='shop')body=`<div class="top" style="margin:0 0 10px"><p>${t('s_shop')}</p><button class="btn pri" data-act="product">+ ${t('product')}</button></div><div class="pgrid">${DB.shop.map(p=>`<div class="pc"><div class="pimg">${p.img?`<img src="${esc(imgSrc(p.img))}" alt="">`:`<span class="ic">${esc(p.icon||'—')}</span>`}</div><div class="pb"><span class="bd ${p.status==='sale'?'ok':'warn'}">${t('st_'+p.status)}</span> <span class="bd">${t('k_'+p.kind)}</span><b>${esc(p.name.ru)}</b><span class="hint">${esc(p.sub?.ru||'')}</span><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:6px"><b class="num">${p.status==='sale'?money(p.price):'—'}</b>${editBtns(`data-act="product" data-id="${p.id}"`,`data-delshop="${p.id}"`)}</div></div></div>`).join('')}</div>`;
  if(tab==='news'||tab==='jobs')body=`<div class="top" style="margin:0 0 10px"><p>${t(tab)}</p><button class="btn pri" data-act="newContent">+ ${tab==='news'?t('addNews'):t('addJob')}</button></div>`+tbl([t('date'),t('title'),t('text'),''],DB[tab].slice().sort((a,b)=>b.date.localeCompare(a.date)).map(n=>`<tr>${td(t('date'),fd(n.date))}${td(t('title'),`<b>${esc(n.title)}</b>${n.titleTj?`<br><span class="hint">${esc(n.titleTj)}</span>`:''}`)}${td(t('text'),esc(n.text))}${td('',editBtns(`data-act="newContent" data-id="${n.id}"`,`data-del="${tab}:${n.id}"`),1)}</tr>`));
  if(tab==='apps')body=tbl([t('date'),t('fullName'),t('jobs'),t('note'),t('cv'),t('status'),''],DB.apps.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(a=>`<tr>${td(t('date'),fd(a.date))}${td(t('fullName'),`<b>${esc(a.name)}</b><br><span class="num" style="color:var(--mute)">${esc(a.phone)}</span>`)}${td(t('jobs'),esc(byId('jobs',a.jobId)?.title||a.jobTitle||'—'))}${td(t('note'),`<span title="${esc(a.about)}">${esc(String(a.about||'').slice(0,160))}${String(a.about||'').length>160?'…':''}</span>${a.email?`<br><span class="hint">${esc(a.email)}</span>`:''}${a.link?`<br><a href="${esc(a.link)}" target="_blank" rel="noopener">${esc(a.link)}</a>`:''}`)}${td(t('cv'),a.fileUrl?`<a class="btn sm" href="${esc(a.fileUrl)}" target="_blank" rel="noopener">📎 ${esc(a.file||'CV')}</a>`:`<span class="num">${esc(a.file||'—')}</span>`)}${td(t('status'),`<select class="gsel" data-app="${a.id}" aria-label="${t('status')}">${opts(['new','viewed','invited','rejected'],a.status,x=>({new:t('l_new'),viewed:lang==='tj'?'Дида шуд':'Просмотрен',invited:lang==='tj'?'Даъват шуд':'Приглашён',rejected:t('l_lost')})[x])}</select>`)}${td('',editBtns('',`data-del="apps:${a.id}"`),1)}</tr>`));
  if(tab==='library')body=libBody();
  if(tab==='moments')body=momBody();
  if(tab==='reviews')body=rvBody();
  if(tab==='coupons')body=cpBody();
  if(tab==='appset')body=appSetBody();
  return head('content',t('siteSub'))+pub+tabs+body;
};
ACT.publish=()=>publishSite();
ACT.siteCourse=btn=>{
  const c=byId('courses',+btn.dataset.id),s=c.site||blankSite();
  const ta=(id,l,v,rows=3)=>`<div><label for="${id}">${l}</label><textarea id="${id}" rows="${rows}">${esc(v||'')}</textarea></div>`;
  form(t('siteEdit')+': '+esc(c.name),`<div class="f2">${inp('sc0',t('nameTj'),'text',s.nameTj||c.name)}${inp('sc1',t('lessonMin'),'number',s.len||75,true,'min="20" max="300"')}</div>
   <label>${t('days')}</label><div class="chips" id="scd">${[1,2,3,4,5,6,0].map(d=>`<button type="button" class="chip ${(s.days||[]).includes(d)?'on':''}" data-gd="${d}">${WD[lang][d]}</button>`).join('')}</div>
   <div class="f2">${ta('sc2',t('descRu'),s.desc?.ru)}${ta('sc3',t('descTj'),s.desc?.tj)}${ta('sc4',t('whoRu'),s.who?.ru,2)}${ta('sc5',t('whoTj'),s.who?.tj,2)}${ta('sc6',t('finalRu'),s.final?.ru,2)}${ta('sc7',t('finalTj'),s.final?.tj,2)}${ta('sc8',t('progRu'),(s.prog?.ru||[]).join('\n'),7)}${ta('sc9',t('progTj'),(s.prog?.tj||[]).join('\n'),7)}</div>
   <label class="chk"><input type="checkbox" id="scs" ${s.show?'checked':''}> ${t('showSite')}</label><label class="chk"><input type="checkbox" id="sco" ${s.online?'checked':''}> ${t('onlineToo')}</label><label class="chk"><input type="checkbox" id="scp" ${s.promo?'checked':''}> ${t('promoOn')}</label>`,()=>{
    const lines=id=>$('#'+id).value.split('\n').map(x=>x.trim()).filter(Boolean);
    c.site={...s,nameTj:fv('sc0'),len:+fv('sc1')||75,days:[...document.querySelectorAll('#scd .chip.on')].map(b=>+b.dataset.gd),desc:{ru:fv('sc2'),tj:fv('sc3')},who:{ru:fv('sc4'),tj:fv('sc5')},final:{ru:fv('sc6'),tj:fv('sc7')},prog:{ru:lines('sc8'),tj:lines('sc9')},show:$('#scs').checked,online:$('#sco').checked,promo:$('#scp').checked};
  });
  $('#scd').addEventListener('click',e=>{const b=e.target.closest('[data-gd]');if(b)b.classList.toggle('on')});
};
ACT.product=btn=>{
  const ed=btn?.dataset?.id?DB.shop.find(x=>x.id===+btn.dataset.id):null;let img=ed?.img||'';
  form((ed?t('edit'):'+ '+t('product')),`<div class="f2">${sel('p_k',t('kind'),opts(['book','merch'],ed?.kind||'merch',x=>t('k_'+x)))}${sel('p_s',t('status'),opts(['sale','soon'],ed?.status||'sale',x=>t('st_'+x)))}${inp('p_n',t('nameRu'),'text',ed?.name?.ru||'')}${inp('p_nt',t('nameTj'),'text',ed?.name?.tj||'',false)}${inp('p_sr',t('subRu'),'text',ed?.sub?.ru||'',false)}${inp('p_st',t('subTj'),'text',ed?.sub?.tj||'',false)}${inp('p_p',t('price')+' (сом.)','number',ed?.price??'',false,'min="0" step="1"')}${sel('p_c',t('course'),`<option value="">—</option>`+DB.courses.map(c=>`<option value="${c.id}" ${c.id===ed?.courseId?'selected':''}>${esc(c.name)}</option>`).join(''))}${sel('p_i','3D',`<option value="">—</option>`+opts(ICON_LIST,ed?.icon||''))}</div>
   <label class="chk"><input type="checkbox" id="p_v" ${ed?.variants?'checked':''}> ${t('variants')}</label>
   ${inp('p_e',L2('Цена электронной версии (если отличается)','Нархи версияи электронӣ'),'number',ed?.ePrice||'',false,'min="0"')}
   <label for="p_f">${t('img')}</label><div class="pimg big" id="p_prev">${img?`<img src="${esc(imgSrc(img))}" alt="">`:''}</div><input type="file" id="p_f" accept="image/*"><p class="hint">${t('imgHint')}</p>`,()=>{
    const x={kind:fv('p_k'),status:fv('p_s'),name:{ru:fv('p_n'),tj:fv('p_nt')||fv('p_n')},sub:{ru:fv('p_sr'),tj:fv('p_st')||fv('p_sr')},price:+fv('p_p')||0,courseId:fv('p_c')?+fv('p_c'):null,icon:fv('p_i')||null,variants:$('#p_v').checked,ePrice:$('#p_v').checked&&+fv('p_e')?+fv('p_e'):null,img};
    if(x.status==='sale'&&!x.price){$('#mfErr').textContent=t('price');return false}
    if(ed)Object.assign(ed,x);else DB.shop.push({id:nid(),...x});
  });
  $('#p_f').addEventListener('change',async e=>{const f=e.target.files[0];if(f){img=await toDataURL(f,700);$('#p_prev').innerHTML=`<img src="${img}" alt="">`}});
};

/* ================= ПОМОЩЬ НА СТРАНИЦАХ ================= */
ACT.help=btn=>{const k=btn.dataset.id,list=t('h_'+k);modal(`<h2>${t('helpT')}: ${navLabel(k)}</h2><ol class="prog helpl">${(Array.isArray(list)?list:[]).map(x=>`<li>${esc(x)}</li>`).join('')}</ol><div class="fa"><button class="btn pri" data-close>OK</button></div>`)};

/* ================= СОБЫТИЯ ================= */
document.addEventListener('click',e=>{
  const b=e.target.closest('button,a,tr.click,[data-close]');if(!b)return;const d=b.dataset;
  if(b.matches('[data-close]')){closeM();return}
  if(d.lang){lang=d.lang;try{localStorage.setItem('zihn-lang',lang)}catch(x){}render();return}
  if(d.demo){const u=byId('users',+d.demo);$('#lg').value=u.login;$('#lp').value=u.pass;$('#loginForm').requestSubmit();return}
  if(d.act&&ACT[d.act]){ACT[d.act](b);return}
  if(d.del){const [k,i]=d.del.split(':');doDelete(k,+i);return}
  if(d.enrx){ACT.enrollExisting(+d.enrx);return}
  if(d.gobr){P.br=+d.gobr;try{localStorage.setItem('zihn-br',P.br)}catch(x){}location.hash='dash';render();return}
  if(d.delbr){const id=+d.delbr;if(DB.groups.some(g=>g.branchId===id)||DB.users.some(u=>u.branchId===id&&STAFF_ROLES.includes(u.role))){toast(t('brNotEmpty'));return}confirmDel(()=>{DB.branches=DB.branches.filter(b=>b.id!==id)});return}
  if(d.deltpl){const [k,i]=d.deltpl.split(':');confirmDel(()=>{DB.tpl[k]=DB.tpl[k].filter(x=>x.id!==+i)});return}
  if(d.delshop){confirmDel(()=>{DB.shop=DB.shop.filter(x=>x.id!==+d.delshop)});return}
  if(d.certdef){DB.tpl.certDefault=+d.certdef;saveDB();render();return}
  if(d.certtab){P.cert=d.certtab;render();return}
  if(d.certforce){const en=byId('enr',+d.certforce);issueCert(en);saveDB();render();toast(t('certGiven'));return}
  if(d.tt){P.tt=d.tt;render();return}
  if(d.delhw){if(isDir()||ME.role==='teacher')confirmDel(()=>{DB.hw=DB.hw.filter(x=>x.id!==+d.delhw);DB.subs=DB.subs.filter(x=>x.hwId!==+d.delhw)});return}
  if(d.cred){showCreds([byId('users',+d.cred)]);return}
  if(d.copy){const u=byId('users',+d.copy);(navigator.clipboard?navigator.clipboard.writeText(credText(u)):Promise.reject()).then(()=>toast(t('copied')),()=>toast('✗'));return}
  if(d.pw){const u=byId('users',+d.pw);u.pass=makePass();saveDB();showCreds([u]);return}
  if(d.stu){ACT.stuCard(+d.stu);return}
  if(d.grp){ACT.grpCard(+d.grp);return}
  if(d.hw){e.preventDefault();ACT.hwCard(+d.hw);return}
  if(d.submit){ACT.submitHw(+d.submit);return}
  if(d.mysub){ACT.mySub(+d.mysub);return}
  if(d.jgo){P.jg=+d.jgo;P.jd=null;closeM();return}
  if(d.sf){P.f=d.sf;render();return}
  if(d.jt){P.jt=d.jt;render();return}
  if(d.rp){P.rp=d.rp;render();return}
  if(d.rsec){P.rs[d.rsec]=P.rs[d.rsec]?0:1;render();return}
  if(d.jday){P.jd=d.jday;render();return}
  if(d.ft){P.ft=d.ft;render();return}
  if(d.ct){P.ct=d.ct;if(d.ct==='reviews')P.rvList=undefined;if(d.ct==='coupons')P.cpList=undefined;if(d.ct==='appset')P.aset=undefined;render();return}
  if(d.lf!==undefined){P.lf=d.lf;render();return}
  if(d.wo!==undefined){P.wo=d.wo==='0'?0:(P.wo||0)+(+d.wo);render();return}
  if(d.att){const cur=DB.att[d.att],same=(d.v==='p'&&(cur==='p'||cur==='l'))||(d.v==='a'&&(cur==='a'||cur==='e'));if(same)delete DB.att[d.att];else DB.att[d.att]=d.v;
    if(d.v==='a'&&!same){const [g,dd,sid]=d.att.split('|');DB.grades=DB.grades.filter(x=>!(x.groupId===+g&&x.date===dd&&x.studentId===+sid))}saveDB();render();return}
  if(d.ef){const en=byId('enr',+d.ef);finishEnr(en);saveDB();render();ACT.stuCard(en.studentId);return}
  if(d.er){const en=byId('enr',+d.er);en.status='active';delete en.endDate;delete en.reason;saveDB();render();ACT.stuCard(en.studentId);return}
  if(d.ed){const en=byId('enr',+d.ed);form(t('markDrop'),`<div class="f2">${sel('d1',t('reason'),opts(WHY,'time',x=>t('why_'+x)))}${inp('d2',t('date'),'date',TODAY)}</div>`,()=>{en.status='dropped';en.endDate=fv('d2');en.reason=fv('d1');return ()=>ACT.stuCard(en.studentId)});return}
});
document.addEventListener('change',e=>{
  const el=e.target,d=el.dataset;
  if(d.lead){byId('leads',+d.lead).status=el.value;saveDB();render();toast(t('saved'))}
  else if(d.gpart){const [sid,part]=d.gpart.split(':'),v=el.value===''?null:Math.max(0,Math.min(50,Math.round(+el.value)));
    let ex=DB.grades.find(x=>x.studentId===+sid&&x.groupId===P.jg&&x.date===P.jd);
    if(!ex){if(v==null)return;ex={id:nid(),studentId:+sid,groupId:P.jg,date:P.jd};DB.grades.push(ex)}
    ex[part]=v;if(ex.hw==null&&ex.act==null)DB.grades=DB.grades.filter(x=>x!==ex);else ex.value=(ex.hw||0)+(ex.act||0);
    saveDB();toast(t('saved'));render();const nx=document.querySelector(`[data-gpart="${sid}:${part}"]`)?.closest('tr')?.nextElementSibling?.querySelector(`[data-gpart$=":${part}"]`);nx?.focus()}
  else if(d.subg){const s=byId('subs',+d.subg);s.grade=el.value===''?null:Math.max(0,Math.min(100,Math.round(+el.value)));el.value=s.grade??'';saveDB();toast(t('saved'))}
  else if(d.app){byId('apps',+d.app).status=el.value;saveDB();render()}
});
$('#ovX').addEventListener('click',closeM);
$('#ov').addEventListener('click',e=>{if(e.target.id==='ov')closeM()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeM()});
addEventListener('hashchange',render);
$('#logout').addEventListener('click',()=>{if(CLOUD){cloudLogout();return}ME=null;try{localStorage.removeItem('zihn-sys-me')}catch(e){}location.hash='';render()});
$('#loginForm').addEventListener('submit',async e=>{e.preventDefault();const btn=e.target.querySelector('.btn.pri');
  if(CLOUD){btn.disabled=true;$('#lerr').textContent='';try{const ok=await cloudLogin($('#lg').value,$('#lp').value);if(!ok){$('#lerr').textContent=t('badLogin');return}location.hash='';render();syncLeads(false)}catch(err){$('#lerr').textContent=t('netOff')+': '+err.message}finally{btn.disabled=false}return}
  if(login($('#lg').value,$('#lp').value)){$('#lerr').textContent='';location.hash='';render();syncLeads(false)}else $('#lerr').textContent=t('badLogin')});

/* ---------- экран входа ---------- */
let netOn=false;
function renderLogin(){
  const pick=r=>DB.users.find(u=>u.role===r&&(r==='student'||r==='parent'?u.demo:true));
  $('#demoBtns').innerHTML=DB.demo?['director','manager','admin','accountant','partner','teacher','student','parent'].map(r=>{const u=pick(r);return u?`<button type="button" class="chip" data-demo="${u.id}">${t('r_'+r)} · <span class="num">${esc(u.login)}</span></button>`:''}).join(''):'';
  $('.demo').hidden=!DB.demo||CLOUD;
  if(netOn)return;netOn=true;
  const cv=$('#lnet'),ctx=cv.getContext('2d'),RM=matchMedia('(prefers-reduced-motion:reduce)').matches;let W,H,N=[];
  const rs=()=>{W=cv.clientWidth;H=cv.clientHeight;const r=Math.min(devicePixelRatio||1,2);cv.width=W*r;cv.height=H*r;ctx.setTransform(r,0,0,r,0,0);N=Array.from({length:Math.round(W*H/9000)},()=>({x:Math.random()*W,y:Math.random()*H,vx:(Math.random()-.5)*.3,vy:(Math.random()-.5)*.3}))};
  const ro=new ResizeObserver(rs);ro.observe(cv);rs();
  const fr=()=>{if(!$('#loginView').hidden){ctx.clearRect(0,0,W,H);for(const a of N){if(!RM){a.x+=a.vx;a.y+=a.vy;if(a.x<0||a.x>W)a.vx*=-1;if(a.y<0||a.y>H)a.vy*=-1}}
    for(let i=0;i<N.length;i++)for(let j=i+1;j<N.length;j++){const a=N[i],b=N[j],dd=Math.hypot(a.x-b.x,a.y-b.y);if(dd<120){ctx.strokeStyle=`rgba(94,240,180,${(1-dd/120)*.3})`;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke()}}
    N.forEach((a,i)=>{ctx.fillStyle=i%7?'rgba(94,240,180,.8)':'#c8f53b';ctx.beginPath();ctx.arc(a.x,a.y,i%7?1.6:3,0,7);ctx.fill()})}if(!RM)requestAnimationFrame(fr)};
  fr();
}

/* ================= ПРИЛОЖЕНИЕ: библиотека, моменты, отзывы, купоны ================= */
const L2=(ru,tj)=>lang==='tj'?tj:ru;
const safeName=n=>String(n||'file').toLowerCase().replace(/[^a-z0-9._-]+/g,'-').slice(-60);
function libBody(){
  const rows=DB.library.slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
  return `<div class="top" style="margin:0 0 10px"><p>${L2('Бесплатные файлы для студентов: появляются в приложении в разделе «Библиотека».','Файлҳои ройгон барои донишҷӯён: дар барнома дар бахши «Китобхона» пайдо мешаванд.')}</p><button class="btn pri" data-act="libItem">+ ${L2('Файл','Файл')}</button></div>`+
  tbl([t('date'),t('title'),L2('Категория','Категория'),L2('Файл','Файл'),''],rows.map(x=>`<tr>${td(t('date'),fd(x.date||TODAY))}${td(t('title'),`<b>${esc(x.title)}</b>${x.titleTj?`<br><span class="hint">${esc(x.titleTj)}</span>`:''}${x.show===false?` <span class="bd warn">${t('hidden')}</span>`:''}`)}${td(L2('Категория','Категория'),esc(x.cat||'—'))}${td(L2('Файл','Файл'),`<a class="btn sm" href="${esc(x.url)}" target="_blank" rel="noopener">📎 ${esc(String(x.kind||'link').toUpperCase())}</a>`)}${td('',editBtns(`data-act="libItem" data-id="${x.id}"`,`data-del="library:${x.id}"`),1)}</tr>`));
}
function momBody(){
  const rows=DB.moments.slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
  return `<div class="top" style="margin:0 0 10px"><p>${L2('Работы студентов: видны в приложении («Моменты») и на сайте.','Корҳои донишҷӯён: дар барнома («Лаҳзаҳо») ва дар сайт дида мешаванд.')}</p><button class="btn pri" data-act="moment">+ ${L2('Работа','Кор')}</button></div>`+
  `<div class="pgrid">${rows.map(m=>`<div class="pc"><div class="pimg">${m.img?`<img src="${esc(m.img)}" alt="">`:`<span class="ic">★</span>`}</div><div class="pb">${m.show===false?`<span class="bd warn">${t('hidden')}</span>`:`<span class="bd ok">${t('onSite')}</span>`}<b>${esc(m.title)}</b><span class="hint">${esc([m.author,m.course].filter(Boolean).join(' · '))}</span><div style="display:flex;justify-content:flex-end;margin-top:6px">${editBtns(`data-act="moment" data-id="${m.id}"`,`data-del="moments:${m.id}"`)}</div></div></div>`).join('')}</div>`;
}
const onlineOnly=()=>`<div class="panel"><p class="sub">${L2('Этот раздел работает при входе в онлайн-систему центра.','Ин бахш ҳангоми вуруд ба системаи онлайн кор мекунад.')}</p></div>`;
function rvBody(){
  if(!ONLINE||!TOK)return onlineOnly();
  if(P.rvList===undefined){P.rvList=null;rpc('sys_reviews',{p_token:TOK}).then(r=>{P.rvList=r||[];render()}).catch(e=>{P.rvList=[];toast('⚠ '+e.message)})}
  if(!P.rvList)return `<p class="sub">…</p>`;
  const ctxN={game:L2('игра','бозӣ'),quiz:L2('квиз','квиз'),course:L2('курс','курс'),gift:L2('подарок','тӯҳфа'),app:L2('приложение','барнома')};
  const stN={pending:L2('Ждёт проверки','Интизори санҷиш'),published:L2('Опубликован','Нашр шуд'),hidden:L2('Скрыт','Пинҳон')};
  return `<p class="sub" style="margin-bottom:10px">${L2('Отзывы из приложения. Опубликованные видны в приложении («Моменты») и на сайте.','Фикрҳо аз барнома. Нашршудаҳо дар барнома ва сайт дида мешаванд.')}</p>`+
  tbl([t('date'),t('fullName'),L2('Оценка','Баҳо'),L2('Отзыв','Фикр'),t('status'),''],P.rvList.map(r=>`<tr>${td(t('date'),esc(r.date))}${td(t('fullName'),`<b>${esc(r.name)}</b><br><span class="hint">${esc(ctxN[r.ctx]||r.ctx)}${r.course?' · '+esc(r.course):''}</span>`)}${td(L2('Оценка','Баҳо'),`<span style="color:#ffd66b">${'★'.repeat(r.rating)}${'☆'.repeat(5-r.rating)}</span>`)}${td(L2('Отзыв','Фикр'),esc(r.text))}${td(t('status'),`<select class="gsel" data-rvst="${r.id}" aria-label="${t('status')}">${opts(['pending','published','hidden'],r.status,x=>stN[x])}</select>`)}${td('',`<button class="btn sm" data-act="rvDel" data-id="${r.id}" aria-label="${t('delete')||'×'}">✕</button>`,1)}</tr>`));
}
function cpBody(){
  if(!ONLINE||!TOK)return onlineOnly();
  if(P.cpList===undefined){P.cpList=null;rpc('sys_coupons',{p_token:TOK}).then(r=>{P.cpList=r||[];render()}).catch(e=>{P.cpList=[];toast('⚠ '+e.message)})}
  if(!P.cpList)return `<p class="sub">…</p>`;
  const stN={new:L2('Активен','Фаъол'),used:L2('Использован','Истифода шуд'),expired:L2('Истёк','Мӯҳлат гузашт'),cancelled:L2('Отменён','Бекор шуд')};
  return `<div class="panel" style="margin-bottom:12px"><p class="sub">${L2('Купоны студенты получают в приложении: каждые 500 XP — подарочная коробка со скидкой 5, 10, 15 или 20% на курс. При записи отметьте купон использованным.','Купонҳоро донишҷӯён дар барнома мегиранд: ҳар 500 XP — қуттии тӯҳфа бо тахфифи 5, 10, 15 ё 20% ба курс. Ҳангоми сабти ном купонро истифодашуда қайд кунед.')}</p>
   <form id="cpForm" style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><input id="cpCode" placeholder="ZIHN-XXXXXX" aria-label="${L2('Код купона','Рамзи купон')}" style="max-width:220px" required><button class="btn pri">${L2('Отметить использованным','Истифодашуда қайд кардан')}</button></form></div>`+
  tbl([t('date'),t('fullName'),L2('Код','Рамз'),L2('Скидка','Тахфиф'),L2('До','То'),t('status'),''],P.cpList.map(c=>`<tr>${td(t('date'),esc(c.date))}${td(t('fullName'),esc(c.name||c.studentId))}${td(L2('Код','Рамз'),`<b class="num">${esc(c.code)}</b>`)}${td(L2('Скидка','Тахфиф'),`<b>${c.pct}%</b>`)}${td(L2('До','То'),esc(c.until))}${td(t('status'),`<span class="bd ${c.status==='new'?'ok':c.status==='used'?'':'warn'}">${stN[c.status]||c.status}${c.used?' · '+esc(c.used):''}</span>`)}${td('',c.status==='new'?`<button class="btn sm" data-act="cpUse" data-id="${esc(c.code)}">✓</button>`:c.status==='used'?`<button class="btn sm" data-act="cpUndo" data-id="${esc(c.code)}">↺</button>`:'',1)}</tr>`));
}
ACT.rvDel=btn=>confirmDel(async()=>{try{await rpc('sys_review_set',{p_token:TOK,p_id:+btn.dataset.id,p_status:'deleted'});P.rvList=undefined;render()}catch(e){toast('⚠ '+e.message)}});
ACT.cpUse=async btn=>{try{const r=await rpc('sys_coupon_use',{p_token:TOK,p_code:btn.dataset.id,p_used:true});toast(r&&r.ok?'✓ '+r.pct+'%':'⚠');P.cpList=undefined;render()}catch(e){toast('⚠ '+e.message)}};
ACT.cpUndo=async btn=>{try{await rpc('sys_coupon_use',{p_token:TOK,p_code:btn.dataset.id,p_used:false});P.cpList=undefined;render()}catch(e){toast('⚠ '+e.message)}};
document.addEventListener('change',async e=>{
  const id=e.target.dataset?.rvst;if(!id)return;
  try{await rpc('sys_review_set',{p_token:TOK,p_id:+id,p_status:e.target.value});toast('✓ '+t('saved'));const r=(P.rvList||[]).find(x=>x.id===+id);if(r)r.status=e.target.value}catch(err){toast('⚠ '+err.message)}
});
document.addEventListener('submit',async e=>{
  if(e.target.id!=='cpForm')return;e.preventDefault();
  const code=$('#cpCode').value.trim();if(!code)return;
  try{const r=await rpc('sys_coupon_use',{p_token:TOK,p_code:code,p_used:true});toast(r&&r.ok?'✓ '+code+' · '+r.pct+'%':'⚠ '+L2('Купон не найден','Купон ёфт нашуд'));P.cpList=undefined;render()}catch(err){toast('⚠ '+err.message)}
});
/* загрузка файла в хранилище с подписью прогресса */
async function pickUpload(input,prefix,out,done){
  const f=input.files[0];if(!f)return;
  if(f.size>25*1024*1024){toast('⚠ 25 MB');return}
  out.textContent='⏳ '+f.name;
  try{const url=await upFile(prefix+'/'+nid()+'_'+safeName(f.name),f,f.type);done(url,f);out.innerHTML='✓ <a href="'+esc(url)+'" target="_blank" rel="noopener">'+esc(f.name)+'</a>'}
  catch(err){out.textContent='⚠ '+err.message}
}
ACT.libItem=btn=>{
  const ed=btn?.dataset?.id?DB.library.find(x=>x.id===+btn.dataset.id):null;let url=ed?.url||'',kind=ed?.kind||'';
  const ta=(id,l,v)=>`<div><label for="${id}">${l}</label><textarea id="${id}" rows="2">${esc(v||'')}</textarea></div>`;
  form(ed?t('edit'):'+ '+L2('Файл в библиотеку','Файл ба китобхона'),`<div class="f2">${inp('lb1',t('nameRu'),'text',ed?.title||'')}${inp('lb2',t('nameTj'),'text',ed?.titleTj||'',false)}${ta('lb3',t('descRu'),ed?.desc)}${ta('lb4',t('descTj'),ed?.descTj)}${inp('lb5',L2('Категория (например: ИИ, Веб, Книги)','Категория'),'text',ed?.cat||'',false)}${inp('lb6',L2('Или ссылка (Google Drive и т. п.)','Ё пайванд'),'url',ed&&!/supabase\.co\/storage/.test(ed.url)?ed.url:'',false)}</div>
   <label for="lbf">${L2('Файл (PDF, DOCX, PPTX, ZIP — до 25 МБ)','Файл (то 25 МБ)')}</label><input id="lbf" type="file"><p class="hint" id="lbo">${url?'✓ '+esc(url.split('/').pop()):''}</p>
   <label class="chk"><input type="checkbox" id="lbs" ${ed?.show===false?'':'checked'}> ${L2('Показывать в приложении','Дар барнома нишон додан')}</label>`,()=>{
    const link=fv('lb6');if(link){url=link;kind=(/\.([a-z0-9]+)(\?|$)/i.exec(link)?.[1]||'link').toLowerCase()}
    if(!url){$('#mfErr').textContent=L2('Добавьте файл или ссылку','Файл ё пайванд илова кунед');return false}
    const x={title:fv('lb1'),titleTj:fv('lb2'),desc:fv('lb3'),descTj:fv('lb4'),cat:fv('lb5'),url,kind,show:$('#lbs').checked,date:ed?.date||TODAY};
    if(ed)Object.assign(ed,x);else DB.library.push({id:nid(),...x});
  });
  $('#lbf').addEventListener('change',e=>pickUpload(e.target,'lib',$('#lbo'),(u,f)=>{url=u;kind=(/\.([a-z0-9]+)$/i.exec(f.name)?.[1]||'file').toLowerCase()}));
};
ACT.moment=btn=>{
  const ed=btn?.dataset?.id?DB.moments.find(x=>x.id===+btn.dataset.id):null;let img=ed?.img||'';
  const ta=(id,l,v)=>`<div><label for="${id}">${l}</label><textarea id="${id}" rows="3">${esc(v||'')}</textarea></div>`;
  form(ed?t('edit'):'+ '+L2('Работа студента','Кори донишҷӯ'),`<div class="f2">${inp('mm1',t('nameRu'),'text',ed?.title||'')}${inp('mm2',t('nameTj'),'text',ed?.titleTj||'',false)}${ta('mm3',t('descRu'),ed?.text)}${ta('mm4',t('descTj'),ed?.textTj)}${inp('mm5',L2('Автор (имя студента)','Муаллиф'),'text',ed?.author||'',false)}${sel('mm6',t('course'),`<option value="">—</option>`+DB.courses.map(c=>`<option ${c.name===ed?.course?'selected':''}>${esc(c.name)}</option>`).join(''))}${inp('mm7',L2('Ссылка на работу (сайт, видео)','Пайванд ба кор'),'url',ed?.url||'',false)}</div>
   <label for="mmf">${L2('Фото / скриншот работы','Акси кор')}</label><input id="mmf" type="file" accept="image/*"><div class="pimg" id="mmp" style="max-width:240px;margin-top:8px">${img?`<img src="${esc(img)}" alt="">`:''}</div><p class="hint" id="mmo"></p>
   <label class="chk"><input type="checkbox" id="mms" ${ed?.show===false?'':'checked'}> ${L2('Показывать в приложении и на сайте','Дар барнома ва сайт нишон додан')}</label>`,()=>{
    const x={title:fv('mm1'),titleTj:fv('mm2'),text:fv('mm3'),textTj:fv('mm4'),author:fv('mm5'),course:fv('mm6'),url:fv('mm7'),img,show:$('#mms').checked,date:ed?.date||TODAY};
    if(ed)Object.assign(ed,x);else DB.moments.push({id:nid(),...x});
  });
  $('#mmf').addEventListener('change',e=>pickUpload(e.target,'moments',$('#mmo'),u=>{img=u;$('#mmp').innerHTML=`<img src="${esc(u)}" alt="">`}));
};

/* ================= ПРИЛОЖЕНИЕ, САЙТ И БОТ: настройки из системы ================= */
const leadEv=l=>l.event||(/🎓/.test(l.note||'')?'trial':/🎉/.test(l.note||'')?'opening':'');
function appSetBody(){
  if(!ONLINE||!TOK)return onlineOnly();
  if(!['director','manager'].includes(ME?.role))return `<div class="panel"><p class="sub">${L2('Настройки меняет руководство центра.','Танзимотро роҳбарияти марказ иваз мекунад.')}</p></div>`;
  if(P.aset===undefined){P.aset=null;rpc('sys_settings',{p_token:TOK}).then(r=>{P.aset=r||{};render()}).catch(e=>{P.aset={};toast('⚠ '+e.message)})}
  const S=P.aset;if(!S)return `<p class="sub">…</p>`;
  const tr=S.trial||{on:true,courses:[]},op=S.opening||{},ct=S.contacts||{},ft=S.features||{},gf=S.gifts||{step:500},st=S.stats||{};
  const ck=(id,l,on)=>`<label class="chk"><input type="checkbox" id="${id}" ${on!==false?'checked':''}> ${l}</label>`;
  const ta=(id,l,v,r=2)=>`<div><label for="${id}">${l}</label><textarea id="${id}" rows="${r}">${esc(v||'')}</textarea></div>`;
  const card=(title,sub,body,key)=>`<div class="panel" style="margin-bottom:14px"><h2>${title}</h2><p class="sub" style="margin:4px 0 12px">${sub}</p>${body}<div class="fa"><button class="btn pri" data-act="asetSave" data-id="${key}">${t('save')}</button></div></div>`;
  return `<div class="cards" style="margin-bottom:14px">${kpi(L2('Записи на пробный урок','Сабтҳо ба дарси озмоишӣ'),st.trial||0,L2('за 7 дней: ','дар 7 рӯз: ')+(st.trialNew||0))}${kpi(L2('Регистрации на открытие','Сабтҳо ба кушодашавӣ'),st.opening||0,L2('билеты на розыгрыш','чиптаҳои қуръакашӣ'))}</div>
  <p class="sub" style="margin-bottom:14px">${L2('Здесь настраиваются приложение Zihn AI, сайт и Telegram-бот. Изменения видны сразу, публиковать не нужно. Записи на пробный урок и день открытия приходят в «Заявки» с отметкой 🎓 / 🎉.','Дар ин ҷо барнома, сайт ва Telegram-бот танзим мешаванд. Тағйирот фавран дида мешавад. Сабтҳо ба «Аризаҳо» бо аломати 🎓 / 🎉 меоянд.')}</p>`+
  card('🎓 '+L2('Пробный урок','Дарси озмоишӣ'),L2('Запись в приложении, на сайте и в боте. Если выключить — кнопки записи пропадут везде.','Сабт дар барнома, сайт ва бот. Агар хомӯш кунед — тугмаҳо дар ҳама ҷо пинҳон мешаванд.'),
    ck('as_tr_on',L2('Запись на пробный урок открыта','Сабт ба дарси озмоишӣ кушода аст'),tr.on)+
    `<label>${L2('Для каких курсов (ничего не выбрано — для всех)','Барои кадом курсҳо (ҳеҷ — барои ҳама)')}</label><div class="chips" id="as_tr_c">${DB.courses.map(c=>`<button type="button" class="chip ${(tr.courses||[]).includes(c.id)?'on':''}" data-gd="${c.id}">${esc(c.name)}</button>`).join('')}</div>`+
    `<div class="f2">${ta('as_tr_ru',L2('Особые условия (рус.), например: «по субботам»','Шартҳо (рус.)'),tr.text?.ru)}${ta('as_tr_tj',L2('Особые условия (тоҷ.)','Шартҳо (тоҷ.)'),tr.text?.tj)}</div>`,'trial')+
  card('🎉 '+L2('День открытия','Рӯзи кушодашавӣ'),L2('Дата, место и призы видны в приложении и в боте. Каждый зарегистрированный получает билет на розыгрыш.','Сана, ҷой ва ҷоизаҳо дар барнома ва бот дида мешаванд.'),
    ck('as_op_on',L2('Регистрация открыта','Сабт кушода аст'),op.open)+
    `<div class="f2">${inp('as_op_d',t('date'),'date',op.date||'',false)}${inp('as_op_t',L2('Время','Вақт'),'time',op.time||'',false)}${inp('as_op_pr',L2('Место (рус.)','Ҷой (рус.)'),'text',op.place?.ru||'',false)}${inp('as_op_pt',L2('Место (тоҷ.)','Ҷой (тоҷ.)'),'text',op.place?.tj||'',false)}</div>`+
    ta('as_op_z',L2('Призы — по одному в строке, «рус. | тоҷ.»','Ҷоизаҳо — ҳар сатр як, «рус. | тоҷ.»'),(op.prizes||[]).map(p=>p.ru+(p.tj&&p.tj!==p.ru?' | '+p.tj:'')).join('\n'),4),'opening')+
  card('📞 '+L2('Контакты','Тамос'),L2('Показываются в приложении (раздел «Контакты»), в боте и для кнопок связи.','Дар барнома («Тамос») ва бот нишон дода мешаванд.'),
    `<div class="f2">${inp('as_c_ph',t('phone'),'text',ct.phone||'',false)}${inp('as_c_wa','WhatsApp ('+L2('номер','рақам')+')','text',ct.wa||'',false)}${inp('as_c_tg','Telegram-бот (@...)','text',ct.tg||'',false)}${inp('as_c_ig','Instagram (@...)','text',ct.ig||'',false)}${inp('as_c_si',L2('Сайт','Сайт'),'url',ct.site||'',false)}<div></div>${inp('as_c_ar',L2('Адрес (рус.)','Суроға (рус.)'),'text',ct.address?.ru||'',false)}${inp('as_c_at',L2('Адрес (тоҷ.)','Суроға (тоҷ.)'),'text',ct.address?.tj||'',false)}</div>`,'contacts')+
  card('📱 '+L2('Разделы приложения','Бахшҳои барнома'),L2('Выключенный раздел пропадёт из меню приложения.','Бахши хомӯш аз менюи барнома пинҳон мешавад.'),
    ck('as_f_shop',L2('Магазин','Мағоза'),ft.shop)+ck('as_f_library',L2('Библиотека','Китобхона'),ft.library)+ck('as_f_games',L2('Игры','Бозиҳо'),ft.games)+ck('as_f_feed',L2('Моменты (работы, отзывы, новости)','Лаҳзаҳо'),ft.feed)+ck('as_f_gifts',L2('Подарки и купоны','Тӯҳфаҳо ва купонҳо'),ft.gifts),'features')+
  card('🎁 '+L2('Подарки','Тӯҳфаҳо'),L2('Сколько XP нужно студенту на одну подарочную коробку с купоном (5–20% на курс). Если уменьшить — у студентов сразу появятся новые коробки.','Барои як қуттии тӯҳфа чанд XP лозим аст.'),
    `<div class="f2">${inp('as_g_s',L2('XP на одну коробку (100–5000)','XP барои як қуттӣ'),'number',gf.step||500,false,'min="100" max="5000" step="50"')}</div>`,'gifts');
}
ACT.asetSave=async btn=>{
  const k=btn.dataset.id,chk=id=>!!$('#'+id)?.checked;let v;
  if(k==='trial')v={on:chk('as_tr_on'),courses:[...document.querySelectorAll('#as_tr_c .chip.on')].map(b=>+b.dataset.gd),text:(fv('as_tr_ru')||fv('as_tr_tj'))?{ru:fv('as_tr_ru'),tj:fv('as_tr_tj')}:null};
  if(k==='opening')v={open:chk('as_op_on'),date:fv('as_op_d')||null,time:fv('as_op_t')||null,place:fv('as_op_pr')?{ru:fv('as_op_pr'),tj:fv('as_op_pt')}:null,
    prizes:$('#as_op_z').value.split('\n').map(x=>x.trim()).filter(Boolean).map(x=>{const [ru,tj]=x.split('|').map(y=>y.trim());return {ru,tj:tj||ru}})};
  if(k==='contacts')v={phone:fv('as_c_ph'),wa:fv('as_c_wa'),tg:fv('as_c_tg'),ig:fv('as_c_ig'),site:fv('as_c_si'),address:fv('as_c_ar')?{ru:fv('as_c_ar'),tj:fv('as_c_at')}:null};
  if(k==='features')v={shop:chk('as_f_shop'),library:chk('as_f_library'),games:chk('as_f_games'),feed:chk('as_f_feed'),gifts:chk('as_f_gifts')};
  if(k==='gifts')v={step:+fv('as_g_s')||500};
  btn.disabled=true;
  try{const r=await rpc('sys_settings_set',{p_token:TOK,p_key:k,p_value:v});P.aset[k]=r;toast('✓ '+t('saved'));render()}
  catch(e){toast('⚠ '+e.message);btn.disabled=false}
};
document.addEventListener('click',e=>{const b=e.target.closest('#as_tr_c [data-gd]');if(b)b.classList.toggle('on')});

/* ===== автообновление: если на сайте вышла новая версия системы, предлагаем обновить страницу (чтобы не работать в старой) ===== */
{const APPV='2026122603';let shown=false;
 const chk=async()=>{if(shown||!navigator.onLine)return;try{const r=await fetch('version.json?t='+Date.now(),{cache:'no-store'});if(!r.ok)return;const j=await r.json();
   if(j.v&&j.v!==APPV){shown=true;const d=document.createElement('div');d.setAttribute('role','status');
     d.style.cssText='position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:99999;display:flex;align-items:center;gap:14px;padding:12px 14px 12px 18px;border-radius:16px;background:#10281c;border:1px solid var(--lime,#c8f53b);box-shadow:0 20px 50px -15px #000;color:#eaf7ef;font:600 14px Onest,Inter,sans-serif;max-width:calc(100vw - 24px)';
     d.innerHTML=`<span>✨ ${lang==='tj'?'Версияи нави система омода аст':'Вышла новая версия системы'}</span><button style="border:0;border-radius:10px;padding:9px 14px;background:var(--lime,#c8f53b);color:#06170f;font:800 13px inherit;cursor:pointer">${lang==='tj'?'Навсозӣ':'Обновить'}</button>`;
     d.querySelector('button').onclick=()=>{try{saveDB()}catch(e){}location.reload()};document.body.appendChild(d)}}catch(e){}};
 setTimeout(chk,4000);setInterval(chk,5*60e3);addEventListener('focus',chk)}

/* ===== WhatsApp Business: все кнопки WhatsApp в системе открывают чат с нужным номером и готовым текстом
   там, где вы выбрали на этом устройстве — приложение WhatsApp Business (Android), WhatsApp Web (компьютер)
   или приложение WhatsApp на компьютере. Отправляете вы сами одной кнопкой. ===== */
const WAK='zihn-wa-mode';
function waBtn(){const m=waMode();const l={biz:'WhatsApp Business',web:'WhatsApp Web',desk:'WhatsApp (ПК)',app:'WhatsApp'}[m]||'WhatsApp';return `<button class="btn" data-act="waSettings" title="${L2('Откуда отправлять в WhatsApp','Аз куҷо ба WhatsApp фиристем')}">💬 ${l} ⚙</button>`}
function waMode(){try{return localStorage.getItem('zihn-wa-mode')||''}catch(e){return ''}}
const waSetMode=m=>{try{localStorage.setItem(WAK,m)}catch(e){}};
const isAndroid=/Android/i.test(navigator.userAgent),isIOS=/iPhone|iPad|iPod/i.test(navigator.userAgent),isMob=isAndroid||isIOS;
const WA_MODES=()=>[
  ...(isAndroid?[['biz','💼',L2('WhatsApp Business (приложение)','WhatsApp Business (барнома)'),L2('Сразу открывает наш бизнес-аккаунт на этом телефоне','Фавран аккаунти тиҷоратии моро дар ҳамин телефон мекушояд')]]:[]),
  ...(!isMob?[['web','🌐',L2('WhatsApp Web в браузере','WhatsApp Web дар браузер'),L2('web.whatsapp.com — один раз войдите там нашим бизнес-номером (QR-код)','web.whatsapp.com — як бор бо рақами тиҷоратии мо ворид шавед (QR-код)')],
             ['desk','🖥',L2('Приложение WhatsApp на компьютере','Барномаи WhatsApp дар компютер'),L2('Если на компьютере установлен WhatsApp с нашим бизнес-номером','Агар дар компютер WhatsApp бо рақами тиҷоратии мо насб бошад')]]:[]),
  ['app','📱',L2('Как решит телефон / браузер','Тавре телефон / браузер интихоб кунад'),isIOS?L2('На iPhone откроется приложение, которое установлено (если оба — обычно WhatsApp)','Дар iPhone барномаи насбшуда кушода мешавад'):L2('Обычная ссылка wa.me','Пайванди оддии wa.me')]];
function waUrl(phone,text){let d=String(phone||'').replace(/\D/g,'');if(d.length===9)d='992'+d;const tx=encodeURIComponent(text||'');const m=waMode()||'app';
  if(m==='biz'&&isAndroid)return `intent://send/?phone=${d}&text=${tx}#Intent;scheme=whatsapp;package=com.whatsapp.w4b;S.browser_fallback_url=${encodeURIComponent('https://wa.me/'+d+'?text='+(text?tx:''))};end`;
  if(m==='web'&&!isMob)return `https://web.whatsapp.com/send?phone=${d}&text=${tx}`;
  if(m==='desk'&&!isMob)return `whatsapp://send?phone=${d}&text=${tx}`;
  return `https://wa.me/${d}${text?'?text='+tx:''}`}
function waChooser(then){
  const cur=waMode()||'';document.getElementById('waCh')?.remove();
  const o=document.createElement('div');o.id='waCh';o.setAttribute('role','dialog');o.setAttribute('aria-modal','true');
  o.style.cssText='position:fixed;inset:0;z-index:100000;display:grid;place-items:center;padding:16px;background:rgba(2,10,6,.72);backdrop-filter:blur(6px)';
  o.innerHTML=`<div style="width:min(460px,100%);max-height:90vh;overflow:auto;background:var(--panel,#0f2219);border:1px solid var(--line);border-radius:22px;padding:20px;box-shadow:0 30px 80px -20px #000">
   <div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start"><h2 style="margin:0">💬 ${L2('Откуда отправлять в WhatsApp','Аз куҷо ба WhatsApp фиристем')}</h2><button type="button" class="btn sm" data-wax aria-label="${t('close')}">✕</button></div>
   <p class="sub">${L2('Выбор запомнится на этом устройстве. Откроется чат с нужным номером и готовым текстом — останется нажать «Отправить».','Интихоб дар ҳамин дастгоҳ дар хотир мемонад. Чат бо рақам ва матни тайёр кушода мешавад — танҳо «Фиристодан»-ро пахш кунед.')}</p>
   <div style="display:grid;gap:8px;margin-top:12px">${WA_MODES().map(([k,ic,l,d])=>`<button type="button" class="btn" data-wam="${k}" style="display:flex;gap:12px;align-items:flex-start;justify-content:flex-start;text-align:left;white-space:normal;width:100%;height:auto;padding:12px 14px;${cur===k?'border-color:var(--lime);background:color-mix(in srgb,var(--lime) 10%,transparent)':''}"><span style="font-size:22px">${ic}</span><span><b>${l}</b><br><span class="sub" style="margin:0;font-weight:500">${d}</span></span></button>`).join('')}</div>
   ${isIOS?`<p class="hint" style="margin-top:12px">${L2('На iPhone ссылку нельзя заставить открыть именно WhatsApp Business. Надёжнее: оставить на этом iPhone только WhatsApp Business или отправлять с компьютера через WhatsApp Web.','Дар iPhone маҷбур кардан мумкин нест, ки маҳз WhatsApp Business кушода шавад. Беҳтар: танҳо WhatsApp Business-ро нигоҳ доред ё аз компютер тавассути WhatsApp Web фиристед.')}</p>`:''}</div>`;
  document.body.appendChild(o);const close=()=>o.remove();
  o.addEventListener('click',e=>{if(e.target===o||e.target.closest('[data-wax]'))close()});
  o.querySelectorAll('[data-wam]').forEach(b=>b.addEventListener('click',()=>{waSetMode(b.dataset.wam);close();toast('✓ WhatsApp: '+WA_MODES().find(x=>x[0]===b.dataset.wam)[2]);if(then)then()}))}
/* перехват всех ссылок wa.me в системе */
document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[href^="https://wa.me/"]');if(!a||e.defaultPrevented)return;
  const u=new URL(a.href),phone=u.pathname.slice(1),text=u.searchParams.get('text')||'';e.preventDefault();
  const go=()=>{const url=waUrl(phone,text);if(/^https:\/\/web\.whatsapp/.test(url))window.open(url,'zihn-whatsapp');else if(/^https:/.test(url))window.open(url,'_blank','noopener');else location.href=url};
  if(!waMode()&&WA_MODES().length>1)waChooser(go);else go()},true);
ACT.waSettings=()=>waChooser();
boot();
}
