/* Zihn AI — система управления центром */
{
/* ================= УТИЛИТЫ ================= */
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const ds=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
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
const SYS_URL=/github\.io$/.test(location.hostname)?location.origin+location.pathname:'https://manuchehr1001.github.io/Zihn-ai-website/system/';

/* файлы ДЗ: IndexedDB (до 25 МБ) */
const IDB={db:null,
 open(){return new Promise((res,rej)=>{if(this.db)return res(this.db);try{const r=indexedDB.open('zihn-files',1);r.onupgradeneeded=()=>r.result.createObjectStore('f');r.onsuccess=()=>{this.db=r.result;res(this.db)};r.onerror=()=>rej(r.error)}catch(e){rej(e)}})},
 async put(k,v){const d=await this.open();return new Promise((res,rej)=>{const tx=d.transaction('f','readwrite');tx.objectStore('f').put(v,k);tx.oncomplete=()=>res();tx.onerror=()=>rej(tx.error)})},
 async get(k){const d=await this.open();return new Promise((res,rej)=>{const q=d.transaction('f').objectStore('f').get(k);q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)})}};
const MAXF=25*1024*1024;

/* ================= ТЕКСТЫ ================= */
const T={ru:{
rp:{sub:'Официальный отчёт за период: распечатайте или сохраните в PDF',p_day:'День',p_week:'Неделя',p_month:'Месяц',p_q:'3 месяца',p_h:'6 месяцев',p_year:'Год',end:'По дату',print:'Распечатать',pdf:'Сохранить в PDF',pdfHint:'В окне печати выберите «Сохранить как PDF». Если кнопка не открывает печать в предпросмотре, откройте систему по ссылке GitHub Pages.',sections:'Разделы',title:'Отчёт о деятельности центра',center:'ИИ-центр Zihn AI · Истаравшан',period:'Период',made:'Сформирован',by:'Составил',no:'Рег. номер',s1:'Общие показатели',s2:'Студенты',s3:'Посещаемость и успеваемость',s4:'Финансы',s5:'Должники на дату отчёта',s6:'Заявки',activeEnd:'Учатся на конец периода',newEnr:'Новых записей',fin:'Окончили',drop:'Ушли',rev:'Доходы',exp:'Расходы',profit:'Прибыль',debt:'Долги студентов',leads:'Заявок',conv:'Записались из заявок',att:'Посещаемость',avg:'Средний балл',lessons:'Уроков проведено',studs:'Студентов',newList:'Новые записи',finList:'Окончили курс',dropList:'Ушли с курса',stage:'Этап',reason:'Причина',byCourse:'Доходы и расходы по курсам',byMethod:'Оплаты по способам',byCat:'Расходы по категориям',payList:'Оплаты за период',expList:'Расходы за период',total:'Итого',byStatus:'По статусам',bySource:'По источникам',sign1:'Руководитель',sign2:'Администратор',signDate:'Дата',page:'Документ сформирован в системе Zihn AI',none:'За период нет записей'},lTitle:'Система управления центром',lSub:'Студенты, группы, посещаемость, оценки, домашние задания и оплаты в одном месте. У каждого свой вход и только свои разделы.',lH:'Вход',login:'Логин',pass:'Пароль',enter:'Войти',demoAcc:'Демо-входы (пароль Zihn2026):',badLogin:'Неверный логин или пароль',logout:'Выйти',
r_director:'Руководитель',r_admin:'Администратор',r_teacher:'Учитель',r_student:'Студент',r_parent:'Родитель',
n_reports:'Отчёты',n_dash:'Обзор',n_leads:'Заявки',n_students:'Студенты',n_groups:'Группы',n_courses:'Курсы и цены',n_journal:'Журнал',n_homework:'Домашние задания',n_schedule:'Расписание',n_finance:'Финансы',n_payments:'Оплаты',n_content:'Сайт',n_staff:'Сотрудники',n_settings:'Настройки',n_me:'Главная',n_mygrades:'Оценки',n_myhw:'Задания',n_mygroups:'Мои группы',
demoBar:'Сейчас открыты демо-данные. Попробуйте всё, а перед реальной работой очистите их в настройках.',toSettings:'Настройки',
dashSub:'Главные цифры центра',active:'Учатся сейчас',finished:'Окончили',dropped:'Ушли',retention:'Доходят до конца',revMonth:'Доход за месяц',expMonth:'Расходы за месяц',profit:'Прибыль',debts:'Долги студентов',newLeads:'Новые заявки',conv:'конверсия',margin:'маржа',
chRev:'Доход и расходы',chRevSub:'Последние 6 месяцев',income:'Доход',expense:'Расход',chDrop:'Когда уходят студенты',chDropSub:'Этап курса в момент ухода',chWhy:'Почему уходят',chCourse:'По курсам',attG:'Посещаемость по группам',
st_w1:'В первую неделю',st_m1:'В первый месяц',st_h1:'До середины курса',st_h2:'После середины',
course:'Курс',group:'Группа',groups:'Группы',teacher:'Учитель',student:'Студент',revenue:'Доход',expenses:'Расходы',
s_active:'Учится',s_finished:'Окончил',s_dropped:'Ушёл',debt:'Долг',all:'Все',search:'Поиск по имени или телефону',addStudent:'Студент',
first:'Имя',last:'Фамилия',patr:'Отчество',fullName:'Имя и фамилия',phone:'Телефон',parent:'Родитель',parentName:'Имя родителя',parentPhone:'Телефон родителя',parentAuto:'Имя родителя заполняется само по отчеству студента, можно исправить. Логин и пароль родителя создаются автоматически.',source:'Источник',status:'Статус',attendance:'Посещаемость',balance:'Баланс',date:'Дата',sum:'Сумма',note:'Комментарий',method:'Способ',category:'Категория',
save:'Сохранить',cancel:'Отмена',del:'Удалить',edit:'Изменить',close:'Закрыть',saved:'Сохранено',deleted:'Удалено',confirmDel:'Точно удалить?',confirmDelHint:'Это действие нельзя отменить.',yes:'Да, удалить',
enroll:'Записать в группу',markFin:'Окончил',markDrop:'Ушёл',restore:'Вернуть',reason:'Причина ухода',addPay:'Оплата',enrollments:'Обучение',payments:'Оплаты',avgGrade:'Средний балл',absences:'Пропуски',access:'Доступ в систему',sendAccess:'Отправить доступ',
why_price:'Дорого',why_time:'Нет времени',why_hard:'Сложно',why_far:'Далеко',why_move:'Переезд',why_other:'Другое',
src_insta:'Instagram',src_site:'Сайт',src_wa:'WhatsApp',src_friend:'Знакомые',src_event:'Воркшоп/событие',
newGroup:'Группа',name:'Название',days:'Дни',time:'Время',start:'Начало',room:'Аудитория',lessonsDone:'уроков проведено',
journalSub:'Выберите день урока: отметьте, кто был, и поставьте баллы за домашнее задание и активность',hwPart:'ДЗ',actPart:'Активность',total:'Итого',hwForLesson:'ДЗ к этому уроку',hwGot:'сдал',hwNo:'не сдал',noHwLesson:'К этому уроку не было ДЗ',scoreRule:'ДЗ до 50 + активность до 50 = балл урока из 100',allWere:'Все были',lessonNo:'Урок',marked:'Отмечено',notMarked:'Не отмечен',upcoming:'Будущий урок: отметки откроются в день урока',avgLesson:'Средний балл урока',lesson:'Урок',present:'Был',late:'Опоздал',absent:'Не был',excused:'Уваж.',grade:'Балл',overview:'Сводка',mark:'Отметка',lastLessons:'Последние уроки',
hwSub:'Задания, сдача и проверка',newHw:'Задание',title:'Название',desc:'Описание',due:'Срок',submitted:'Сдали',notSubmitted:'Не сдал',checked:'Проверено',submit:'Сдать',answer:'Ваш ответ',answerPh:'Напишите ответ, пояснение к работе или ссылку',attach:'Прикрепить файлы или фото',attachHint:'Фото, PDF, Word, презентации, архивы. Всего до 25 МБ',tooBig:'Файлы больше 25 МБ. Уменьшите или уберите часть.',needAnswer:'Напишите ответ или прикрепите файл',hwDone:'Сдано',hwLate:'Просрочено',hwOpen:'Нужно сдать',files:'Файлы',open:'Открыть',myAnswer:'Ваш ответ',
schedSub:'Занятия на неделю',today:'Сегодня',prevW:'← Неделя',nextW:'Неделя →',
leadsSub:'Заявки с сайта, Instagram и WhatsApp',l_new:'Новая',l_contacted:'Связались',l_trial:'Пробный урок',l_enrolled:'Записан',l_lost:'Отказ',newLead:'Заявка',toStudent:'Записать',
finSub:'Доходы, расходы и прибыль',paySub:'Приём оплат и должники',period:'Период',allTime:'Весь период',byCat:'Расходы по категориям',byCourse:'Прибыль по курсам',addExp:'Расход',payList:'Оплаты',expList:'Расходы',debtList:'Должники',todayPays:'Принято сегодня',monthPays:'Оплат за месяц',
c_rent:'Аренда',c_salary:'Зарплата',c_ads:'Реклама',c_print:'Печать',c_merch:'Мерч',c_equip:'Техника',c_util:'Коммунальные',c_other:'Прочее',
m_cash:'Наличные',m_alif:'Алиф',m_eskhata:'Эсхата',
coursesSub:'Курсы, длительность и цена в месяц',addCourse:'Курс',price:'Цена в месяц',firstPrice:'1-й месяц (скидка)',firstHint:'Скидка на первый месяц. Действует для новых записей, у уже записанных цена не меняется. Оставьте пустым, если скидки нет.',firstMonth:'1-й месяц',nextMonths:'дальше',months:'Месяцев',cat:'Направление',color:'Цвет',
contentSub:'Новости, вакансии и отклики на сайте',news:'Новости',jobs:'Вакансии',apps:'Отклики',text:'Текст',addNews:'Новость',addJob:'Вакансия',cv:'Резюме',
staffSub:'Кто работает в центре и что ему доступно',role:'Роль',addUser:'Сотрудник',resetPass:'Новый пароль',loginTaken:'Такой логин уже есть',loginAuto:'Логин создаётся из имени латиницей, можно изменить.',passAuto:'Пароль создаётся автоматически.',
rd_director:'Всё: финансы, сотрудники, курсы, изменение и удаление любых данных',rd_admin:'Заявки, запись студентов, группы, расписание, приём оплат',rd_teacher:'Свои группы: посещаемость, баллы, домашние задания, расписание',
setSub:'Язык, пароль и данные',syncH:'Заявки с сайта',syncOn:'Заявки с сайта приходят сюда автоматически, проверка каждую минуту. Введите staff-ключ из настройки базы.',syncOff:'Онлайн-база ещё не подключена: заявки с сайта пока приходят в WhatsApp. Настройка описана в файле SETUP.md.',staffKey:'Staff-ключ',syncNow:'Сохранить и проверить',syncLast:'Последняя проверка',syncNone:'Новых заявок нет',language:'Язык',myPass:'Сменить пароль',curPass:'Текущий пароль',newPass:'Новый пароль',badCur:'Текущий пароль неверный',badNew:'Пароль не подходит под правила',pr_len:'Не меньше 6 символов',pr_up:'Хотя бы одна большая буква',pr_low:'Хотя бы одна маленькая буква',pr_dig:'Хотя бы одна цифра',backup:'Резервная копия',exportJ:'Скачать копию',importJ:'Загрузить копию',copyJ:'Скопировать данные',resetDemo:'Вернуть демо-данные',clearAll:'Очистить и начать работу',clearHint:'Удалит все демо-данные. Останется вход руководителя: rahbar / Zihn2026. Сразу смените пароль.',dataNote:'Сейчас данные хранятся в этом браузере. Чтобы учителя, студенты и родители входили со своих телефонов, систему подключают к онлайн-базе (следующий этап).',
credTitle:'Доступ готов',credSub:'Отправьте логин и пароль человеку. После входа он сам сменит пароль в настройках.',sendWa:'WhatsApp',sendSms:'SMS',copy:'Копировать текст',copied:'Скопировано',noPhone:'Телефон не указан: скопируйте текст и отправьте сами',
hello:'Салом',myAtt:'Посещаемость',myAbs:'Пропуски',myAvg:'Средний балл',myPay:'Оплата',nextLessons:'Ближайшие занятия',recentGrades:'Последние оценки',hwToDo:'Задания к сдаче',childOf:'Ребёнок',readOnly:'Только просмотр',
pay_ok:'Оплачено',pay_soon:'Скоро оплата',pay_over:'Просрочено',pay_done:'Курс оплачен',pay_closed:'Закрыто',nextPay:'Следующая оплата',payUntil:'до',overdueSince:'срок был',monthsPaid:'Оплачено месяцев',noDebt:'Долгов нет',perMonth:'мес.',
none:'Пока пусто',login2:'Логин',pass2:'Пароль',
msgHi:'Салом',msgReg:'Вас зарегистрировали в системе ИИ-центра Zihn AI.',msgRole:'Роль',msgChild:'Здесь вы видите оценки, пропуски, расписание и оплату вашего ребёнка',msgLink:'Вход',msgChange:'После входа смените пароль в разделе «Настройки».'
},tj:{
rp:{sub:'Ҳисоботи расмӣ барои давра: чоп кунед ё ҳамчун PDF нигоҳ доред',p_day:'Рӯз',p_week:'Ҳафта',p_month:'Моҳ',p_q:'3 моҳ',p_h:'6 моҳ',p_year:'Сол',end:'То сана',print:'Чоп кардан',pdf:'Ҳамчун PDF',pdfHint:'Дар равзанаи чоп «Save as PDF»-ро интихоб кунед. Агар дар пешнамоиш чоп кушода нашавад, системаро аз пайванди GitHub Pages кушоед.',sections:'Қисмҳо',title:'Ҳисобот дар бораи фаъолияти марказ',center:'Маркази зеҳни сунъии Zihn AI · Истаравшан',period:'Давра',made:'Сохта шуд',by:'Тартиб дод',no:'Рақами сабт',s1:'Нишондиҳандаҳои умумӣ',s2:'Донишҷӯён',s3:'Ҳозиршавӣ ва пешрафт',s4:'Молия',s5:'Қарздорон ба санаи ҳисобот',s6:'Аризаҳо',activeEnd:'Дар охири давра таҳсил мекунанд',newEnr:'Сабтҳои нав',fin:'Хатм карданд',drop:'Рафтанд',rev:'Даромад',exp:'Хароҷот',profit:'Фоида',debt:'Қарзи донишҷӯён',leads:'Аризаҳо',conv:'Аз аризаҳо сабт шуданд',att:'Ҳозиршавӣ',avg:'Холи миёна',lessons:'Дарсҳои гузашта',studs:'Донишҷӯён',newList:'Сабтҳои нав',finList:'Курсро хатм карданд',dropList:'Аз курс рафтанд',stage:'Марҳила',reason:'Сабаб',byCourse:'Даромад ва хароҷот аз рӯи курсҳо',byMethod:'Пардохтҳо аз рӯи усул',byCat:'Хароҷот аз рӯи категория',payList:'Пардохтҳо дар давра',expList:'Хароҷот дар давра',total:'Ҳамагӣ',byStatus:'Аз рӯи ҳолат',bySource:'Аз рӯи манбаъ',sign1:'Роҳбар',sign2:'Маъмур',signDate:'Сана',page:'Ҳуҷҷат дар системаи Zihn AI сохта шудааст',none:'Дар давра сабт нест'},lTitle:'Системаи идоракунии марказ',lSub:'Донишҷӯён, гурӯҳҳо, ҳозиршавӣ, баҳо, вазифаи хонагӣ ва пардохт дар як ҷо. Ҳар кас вуруд ва қисмҳои худро дорад.',lH:'Вуруд',login:'Логин',pass:'Парол',enter:'Ворид шудан',demoAcc:'Вурудҳои намунавӣ (парол Zihn2026):',badLogin:'Логин ё парол нодуруст аст',logout:'Баромадан',
r_director:'Роҳбар',r_admin:'Маъмур',r_teacher:'Омӯзгор',r_student:'Донишҷӯ',r_parent:'Волидайн',
n_reports:'Ҳисоботҳо',n_dash:'Шарҳ',n_leads:'Аризаҳо',n_students:'Донишҷӯён',n_groups:'Гурӯҳҳо',n_courses:'Курсҳо ва нарх',n_journal:'Журнал',n_homework:'Вазифаи хонагӣ',n_schedule:'Ҷадвал',n_finance:'Молия',n_payments:'Пардохтҳо',n_content:'Сайт',n_staff:'Кормандон',n_settings:'Танзимот',n_me:'Асосӣ',n_mygrades:'Баҳоҳо',n_myhw:'Вазифаҳо',n_mygroups:'Гурӯҳҳои ман',
demoBar:'Ҳоло маълумоти намунавӣ кушода аст. Ҳамаашро санҷед ва пеш аз кори воқеӣ онро дар танзимот тоза кунед.',toSettings:'Танзимот',
dashSub:'Рақамҳои асосии марказ',active:'Ҳоло таҳсил мекунанд',finished:'Хатм карданд',dropped:'Рафтанд',retention:'То охир мерасанд',revMonth:'Даромади моҳ',expMonth:'Хароҷоти моҳ',profit:'Фоида',debts:'Қарзи донишҷӯён',newLeads:'Аризаҳои нав',conv:'табдил',margin:'фоиданокӣ',
chRev:'Даромад ва хароҷот',chRevSub:'6 моҳи охир',income:'Даромад',expense:'Хароҷот',chDrop:'Донишҷӯён кай мераванд',chDropSub:'Марҳилаи курс ҳангоми рафтан',chWhy:'Чаро мераванд',chCourse:'Аз рӯи курсҳо',attG:'Ҳозиршавӣ аз рӯи гурӯҳҳо',
st_w1:'Дар ҳафтаи аввал',st_m1:'Дар моҳи аввал',st_h1:'То нимаи курс',st_h2:'Баъд аз нимаи курс',
course:'Курс',group:'Гурӯҳ',groups:'Гурӯҳҳо',teacher:'Омӯзгор',student:'Донишҷӯ',revenue:'Даромад',expenses:'Хароҷот',
s_active:'Таҳсил мекунад',s_finished:'Хатм кард',s_dropped:'Рафт',debt:'Қарз',all:'Ҳама',search:'Ҷустуҷӯ аз рӯи ном ё телефон',addStudent:'Донишҷӯ',
first:'Ном',last:'Насаб',patr:'Номи падар',fullName:'Ному насаб',phone:'Телефон',parent:'Волидайн',parentName:'Номи волидайн',parentPhone:'Телефони волидайн',parentAuto:'Номи волидайн аз рӯи номи падари донишҷӯ худкор пур мешавад, тағйир додан мумкин. Логин ва пароли волидайн худкор сохта мешаванд.',source:'Манбаъ',status:'Ҳолат',attendance:'Ҳозиршавӣ',balance:'Баланс',date:'Сана',sum:'Маблағ',note:'Шарҳ',method:'Усул',category:'Категория',
save:'Нигоҳ доштан',cancel:'Бекор',del:'Нест кардан',edit:'Тағйир',close:'Пӯшидан',saved:'Нигоҳ дошта шуд',deleted:'Нест шуд',confirmDel:'Дар ҳақиқат нест кунем?',confirmDelHint:'Ин амалро баргардондан ғайриимкон аст.',yes:'Ҳа, нест кун',
enroll:'Ба гурӯҳ сабт кардан',markFin:'Хатм кард',markDrop:'Рафт',restore:'Баргардондан',reason:'Сабаби рафтан',addPay:'Пардохт',enrollments:'Таҳсил',payments:'Пардохтҳо',avgGrade:'Холи миёна',absences:'Ғоибиҳо',access:'Дастрасӣ ба система',sendAccess:'Фиристодани дастрасӣ',
why_price:'Гарон',why_time:'Вақт нест',why_hard:'Душвор',why_far:'Дур',why_move:'Кӯчидан',why_other:'Дигар',
src_insta:'Instagram',src_site:'Сайт',src_wa:'WhatsApp',src_friend:'Шиносон',src_event:'Воркшоп/чорабинӣ',
newGroup:'Гурӯҳ',name:'Ном',days:'Рӯзҳо',time:'Вақт',start:'Оғоз',room:'Синфхона',lessonsDone:'дарс гузашт',
journalSub:'Рӯзи дарсро интихоб кунед: қайд кунед, кӣ ҳозир буд, ва барои вазифаи хонагӣ ва фаъолнокӣ хол гузоред',hwPart:'Вазифа',actPart:'Фаъолнокӣ',total:'Ҳамагӣ',hwForLesson:'Вазифа ба ин дарс',hwGot:'супорид',hwNo:'насупорид',noHwLesson:'Ба ин дарс вазифа набуд',scoreRule:'Вазифа то 50 + фаъолнокӣ то 50 = холи дарс аз 100',allWere:'Ҳама ҳозир буданд',lessonNo:'Дарс',marked:'Қайд шуд',notMarked:'Қайд нашуд',upcoming:'Дарси оянда: қайдҳо дар рӯзи дарс кушода мешаванд',avgLesson:'Холи миёнаи дарс',lesson:'Дарс',present:'Ҳозир',late:'Дер омад',absent:'Ғоиб',excused:'Сабабнок',grade:'Хол',overview:'Ҷамъбаст',mark:'Қайд',lastLessons:'Дарсҳои охир',
hwSub:'Вазифаҳо, супоридан ва санҷиш',newHw:'Вазифа',title:'Номгӯй',desc:'Тавсиф',due:'Мӯҳлат',submitted:'Супориданд',notSubmitted:'Насупорид',checked:'Санҷида шуд',submit:'Супоридан',answer:'Ҷавоби шумо',answerPh:'Ҷавоб, шарҳ ба кор ё пайвандро нависед',attach:'Замимаи файл ё акс',attachHint:'Акс, PDF, Word, презентатсия, архив. Ҳамагӣ то 25 МБ',tooBig:'Файлҳо аз 25 МБ зиёданд. Кам кунед ё як қисмашро бардоред.',needAnswer:'Ҷавоб нависед ё файл замима кунед',hwDone:'Супорида шуд',hwLate:'Мӯҳлат гузашт',hwOpen:'Бояд супорид',files:'Файлҳо',open:'Кушодан',myAnswer:'Ҷавоби шумо',
schedSub:'Машғулиятҳои ҳафта',today:'Имрӯз',prevW:'← Ҳафта',nextW:'Ҳафта →',
leadsSub:'Аризаҳо аз сайт, Instagram ва WhatsApp',l_new:'Нав',l_contacted:'Тамос гирифтем',l_trial:'Дарси озмоишӣ',l_enrolled:'Сабт шуд',l_lost:'Рад',newLead:'Ариза',toStudent:'Сабт кардан',
finSub:'Даромад, хароҷот ва фоида',paySub:'Қабули пардохт ва қарздорон',period:'Давра',allTime:'Тамоми давра',byCat:'Хароҷот аз рӯи категория',byCourse:'Фоида аз рӯи курсҳо',addExp:'Хароҷот',payList:'Пардохтҳо',expList:'Хароҷотҳо',debtList:'Қарздорон',todayPays:'Имрӯз қабул шуд',monthPays:'Пардохтҳои моҳ',
c_rent:'Иҷора',c_salary:'Музди меҳнат',c_ads:'Реклама',c_print:'Чоп',c_merch:'Мерч',c_equip:'Техника',c_util:'Коммуналӣ',c_other:'Дигар',
m_cash:'Нақд',m_alif:'Алиф',m_eskhata:'Эсхата',
coursesSub:'Курсҳо, давомнокӣ ва нархи моҳона',addCourse:'Курс',price:'Нархи моҳона',firstPrice:'Моҳи 1 (тахфиф)',firstHint:'Тахфиф барои моҳи аввал. Барои сабтҳои нав амал мекунад, нархи сабтшудагон тағйир намеёбад. Агар тахфиф набошад, холӣ гузоред.',firstMonth:'Моҳи 1',nextMonths:'баъд',months:'Моҳ',cat:'Самт',color:'Ранг',
contentSub:'Хабарҳо, ҷойҳои корӣ ва аризаҳо дар сайт',news:'Хабарҳо',jobs:'Ҷойҳои корӣ',apps:'Аризаҳо',text:'Матн',addNews:'Хабар',addJob:'Ҷойи корӣ',cv:'Резюме',
staffSub:'Кӣ дар марказ кор мекунад ва ба чӣ дастрасӣ дорад',role:'Нақш',addUser:'Корманд',resetPass:'Пароли нав',loginTaken:'Чунин логин аллакай ҳаст',loginAuto:'Логин аз ном бо ҳарфҳои лотинӣ сохта мешавад, тағйир додан мумкин.',passAuto:'Парол худкор сохта мешавад.',
rd_director:'Ҳама чиз: молия, кормандон, курсҳо, тағйир ва нест кардани ҳар маълумот',rd_admin:'Аризаҳо, сабти донишҷӯён, гурӯҳҳо, ҷадвал, қабули пардохт',rd_teacher:'Гурӯҳҳои худ: ҳозиршавӣ, хол, вазифаи хонагӣ, ҷадвал',
setSub:'Забон, парол ва маълумот',syncH:'Аризаҳо аз сайт',syncOn:'Аризаҳо аз сайт ба ин ҷо худкор меоянд, санҷиш ҳар дақиқа. Staff-калидро аз танзимоти пойгоҳ ворид кунед.',syncOff:'Пойгоҳи онлайн ҳоло пайваст нашудааст: аризаҳо аз сайт ҳоло ба WhatsApp меоянд. Танзим дар файли SETUP.md навишта шудааст.',staffKey:'Staff-калид',syncNow:'Нигоҳ доштан ва санҷидан',syncLast:'Санҷиши охирин',syncNone:'Аризаи нав нест',language:'Забон',myPass:'Иваз кардани парол',curPass:'Пароли ҳозира',newPass:'Пароли нав',badCur:'Пароли ҳозира нодуруст аст',badNew:'Парол ба қоидаҳо мувофиқ нест',pr_len:'На камтар аз 6 аломат',pr_up:'Ақаллан як ҳарфи калон',pr_low:'Ақаллан як ҳарфи хурд',pr_dig:'Ақаллан як рақам',backup:'Нусхаи эҳтиётӣ',exportJ:'Боргирии нусха',importJ:'Боркунии нусха',copyJ:'Нусхабардории маълумот',resetDemo:'Баргардондани маълумоти намунавӣ',clearAll:'Тоза кардан ва оғози кор',clearHint:'Ҳамаи маълумоти намунавӣ нест мешавад. Вуруди роҳбар мемонад: rahbar / Zihn2026. Паролро фавран иваз кунед.',dataNote:'Ҳоло маълумот дар ҳамин браузер нигоҳ дошта мешавад. Барои он ки омӯзгорон, донишҷӯён ва волидон аз телефонҳои худ ворид шаванд, система ба пойгоҳи онлайн пайваст мешавад (марҳилаи навбатӣ).',
credTitle:'Дастрасӣ тайёр аст',credSub:'Логин ва паролро ба шахс фиристед. Пас аз вуруд ӯ паролро дар танзимот худаш иваз мекунад.',sendWa:'WhatsApp',sendSms:'SMS',copy:'Нусхабардории матн',copied:'Нусхабардорӣ шуд',noPhone:'Телефон нишон дода нашудааст: матнро нусха карда худатон фиристед',
hello:'Салом',myAtt:'Ҳозиршавӣ',myAbs:'Ғоибиҳо',myAvg:'Холи миёна',myPay:'Пардохт',nextLessons:'Дарсҳои наздик',recentGrades:'Баҳоҳои охирин',hwToDo:'Вазифаҳо барои супоридан',childOf:'Фарзанд',readOnly:'Танҳо барои дидан',
pay_ok:'Пардохт шуд',pay_soon:'Пардохт наздик аст',pay_over:'Мӯҳлат гузашт',pay_done:'Курс пурра пардохт шуд',pay_closed:'Баста',nextPay:'Пардохти навбатӣ',payUntil:'то',overdueSince:'мӯҳлат буд',monthsPaid:'Моҳҳои пардохтшуда',noDebt:'Қарз нест',perMonth:'моҳ',
none:'Ҳоло холӣ',login2:'Логин',pass2:'Парол',
msgHi:'Салом',msgReg:'Шумо дар системаи маркази зеҳни сунъии Zihn AI сабт шудед.',msgRole:'Нақш',msgChild:'Дар ин ҷо баҳо, ғоибиҳо, ҷадвал ва пардохти фарзандатонро мебинед',msgLink:'Вуруд',msgChange:'Пас аз вуруд паролро дар қисми «Танзимот» иваз кунед.'
}};
const t=k=>T[lang][k]??T.ru[k]??k;
const STAT_CLS={active:'ok',finished:'fin',dropped:'out'};
const EXP_CATS=['rent','salary','ads','print','merch','equip','util','other'];
const WHY=['price','time','hard','far','move','other'];
const SRC=['insta','site','wa','friend','event'];
const LSTAT=['new','contacted','trial','enrolled','lost'];
const METH=['cash','alif','eskhata'];
const COL={mint:'#5ef0b4',lime:'#c8f53b',amber:'#ffb85c',coral:'#ff7a6b',blue:'#7cc4ff'};

/* ================= ДАННЫЕ ================= */
/* Слой данных. Сейчас: localStorage (+ IndexedDB для файлов). Следующий этап: онлайн-база. */
const KEY='zihn-sys-db-v2';
let DB=null;
const saveDB=()=>{try{localStorage.setItem(KEY,JSON.stringify(DB))}catch(e){toast('⚠ storage')}};
const nid=()=>(DB.seq=(DB.seq||1000)+1);
const byId=(arr,id)=>DB[arr].find(x=>x.id===id);
const DEMO_PASS='Zihn2026';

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
function loadDB(){try{DB=JSON.parse(localStorage.getItem(KEY))}catch(e){DB=null}if(!DB||!DB.users||(DB.demo&&!DB.v3)){DB=seed();DB.v3=true;saveDB();return}
  if(!DB.v3){DB.courses.forEach(c=>{if(c.firstPrice===undefined&&OPEN_PRICES[c.name]){c.price=250;c.firstPrice=OPEN_PRICES[c.name]}});DB.v3=true;saveDB()}}

/* ================= ВЫЧИСЛЕНИЯ ================= */
const courseOf=g=>(g&&byId('courses',g.courseId))||{name:'—',months:1,price:0,col:'#93bba6',cat:'ai'};
const gEnd=g=>addD(g.start,courseOf(g).months*30);
const stuName=s=>s?s.first+' '+s.last:'—';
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
const inPeriod=(date,per)=>per==='all'||ym(date)===per;
const sumPays=per=>DB.pays.filter(p=>inPeriod(p.date,per)).reduce((a,p)=>a+p.amount,0);
const sumExps=per=>DB.exps.filter(p=>inPeriod(p.date,per)).reduce((a,p)=>a+p.amount,0);

/* ================= РОЛИ И ПРАВА ================= */
let ME=null,P={};
const NAV={
 director:['dash','leads','students','groups','courses','journal','homework','schedule','finance','reports','content','staff','settings'],
 admin:['leads','students','groups','schedule','payments','settings'],
 teacher:['groups','journal','homework','schedule','settings'],
 student:['me','mygrades','myhw','schedule','settings'],
 parent:['me','mygrades','schedule','settings']};
const isDir=()=>ME?.role==='director';
const ICO={reports:'M6 2h9l5 5v15H6zM14 2v6h6M9 13h6M9 17h6M9 9h2',dash:'M4 13h6V4H4zM14 20h6v-9h-6zM14 4v4h6V4zM4 20h6v-3H4z',leads:'M4 4h16v12H8l-4 4zM8 9h8M8 12h5',students:'M16 20v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 20v-1a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',groups:'M3 7l9-4 9 4-9 4zM3 12l9 4 9-4M3 17l9 4 9-4',courses:'M2 8l10-5 10 5-10 5zM6 10v5c3 3 9 3 12 0v-5',journal:'M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9',homework:'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h4',schedule:'M4 6h16v15H4zM4 10h16M8 3v5M16 3v5',finance:'M12 2v20M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6',payments:'M2 6h20v12H2zM2 10h20M6 15h4',content:'M3 5h18v14H3zM3 9h18M7 13h5M7 16h8',staff:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21a8 8 0 0 1 16 0',settings:'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M4 12h2M18 12h2M12 4v2M12 18v2M6.3 6.3l1.4 1.4M16.3 16.3l1.4 1.4M6.3 17.7l1.4-1.4M16.3 7.7l1.4-1.4',me:'M4 11l8-7 8 7v9H4zM10 20v-5h4v5',mygrades:'M12 2l3 6.3 6.9.9-5 4.8 1.2 6.9L12 17.6 5.9 20.9l1.2-6.9-5-4.8 6.9-.9z',myhw:'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 15l2 2 4-4'};
const navLabel=v=>ME&&ME.role==='teacher'&&v==='groups'?t('n_mygroups'):t('n_'+v);
function login(l,p){const u=DB.users.find(x=>x.login.toLowerCase()===l.trim().toLowerCase()&&x.pass===p);if(!u)return false;ME=u;try{localStorage.setItem('zihn-sys-me',u.id)}catch(e){}return true}
function boot(){loadDB();let mid=null;try{mid=+localStorage.getItem('zihn-sys-me')}catch(e){}ME=DB.users.find(u=>u.id===mid)||null;render();setTimeout(()=>syncLeads(false),300)}
function render(){
  document.documentElement.lang=lang==='tj'?'tg':'ru';
  document.querySelectorAll('[data-t]').forEach(el=>el.textContent=t(el.dataset.t));
  document.querySelectorAll('.lang').forEach(el=>el.innerHTML=['tj','ru'].map(l=>`<button data-lang="${l}" class="${l===lang?'on':''}">${l.toUpperCase()}</button>`).join(''));
  if(!ME){$('#loginView').hidden=false;$('#appView').hidden=true;renderLogin();return}
  $('#loginView').hidden=true;$('#appView').hidden=false;
  const allowed=NAV[ME.role];
  let v=(location.hash||'').slice(1);if(!allowed.includes(v))v=allowed[0];
  $('#meAv').textContent=ME.name.split(' ').map(x=>x[0]).join('').slice(0,2);
  $('#meName').textContent=ME.name;$('#meRole').textContent=t('r_'+ME.role);
  const newL=DB.leads.filter(l=>l.status==='new').length,newA=DB.apps.filter(a=>a.status==='new').length;
  $('#nav').innerHTML=allowed.map(k=>`<a href="#${k}" class="${k===v?'on':''}"><svg viewBox="0 0 24 24"><path d="${ICO[k]}"/></svg>${navLabel(k)}${k==='leads'&&newL?`<span class="cnt">${newL}</span>`:''}${k==='content'&&newA?`<span class="cnt">${newA}</span>`:''}</a>`).join('');
  const bar=DB.demo&&isDir()?`<div class="demoBar"><span>${t('demoBar')}</span><a class="btn sm" href="#settings">${t('toSettings')}</a></div>`:'';
  $('#main').innerHTML=bar+VIEWS[v]();
  $('#nav a.on')?.scrollIntoView({inline:'center',block:'nearest'});
  after[v]?.();
}
const head=(k,sub,acts='')=>`<div class="top"><div><h1>${navLabel(k)}</h1>${sub?`<p>${sub}</p>`:''}</div><div class="acts">${acts}</div></div>`;
const kpi=(lbl,val,small='',color='')=>`<div class="kpi"><span>${lbl}</span><b style="${color?'color:'+color:''}">${val}</b>${small?`<small>${small}</small>`:''}</div>`;
const hbars=(rows,max)=>{max=max||Math.max(1,...rows.map(r=>r.v));return `<div class="hb">${rows.map(r=>`<span>${esc(r.l)}</span><div class="tr"><i style="width:${Math.max(r.v?2:0,r.v/max*100)}%;background:${r.c||COL.mint}"></i></div><span class="v">${r.f??r.v}</span>`).join('')}</div>`};
const tbl=(heads,rows,cls='stack')=>rows.length?`<div class="tw"><table class="${cls}"><thead><tr>${heads.map(h=>`<th class="${h.r?'r':''}">${h.l??h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`:`<div class="tw"><div class="empty">${t('none')}</div></div>`;
const td=(l,v,r)=>`<td data-l="${esc(l)}" class="${r?'r':''}">${v}</td>`;
const badge=st=>`<span class="bd ${STAT_CLS[st]||''}">${t('s_'+st)}</span>`;
const opts=(arr,cur,lab=x=>x)=>arr.map(x=>`<option value="${x}" ${String(x)===String(cur)?'selected':''}>${esc(lab(x))}</option>`).join('');
const myGroups=()=>(ME.role==='teacher'?DB.groups.filter(g=>g.teacherId===ME.id):DB.groups.slice()).sort((a,b)=>(gEnd(b)>=TODAY)-(gEnd(a)>=TODAY)||a.time.localeCompare(b.time));
const editBtns=(edit,del)=>`<span class="rowacts">${edit?`<button class="btn sm" ${edit} aria-label="${t('edit')}">✎</button>`:''}${del&&isDir()?`<button class="btn sm dan" ${del} aria-label="${t('del')}">×</button>`:''}</span>`;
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

VIEWS.leads=()=>head('leads',t('leadsSub'),`<button class="btn pri" data-act="newLead">+ ${t('newLead')}</button>`)+
  `<div class="kan">${LSTAT.map(s=>{const ls=DB.leads.filter(l=>l.status===s).sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id);return `<div class="col"><h3><span>${t('l_'+s)}</span><span class="num">${ls.length}</span></h3>${ls.map(l=>`<div class="lc"><div style="display:flex;justify-content:space-between;gap:6px"><b>${esc(l.name)}</b>${editBtns(`data-act="newLead" data-id="${l.id}"`,`data-del="leads:${l.id}"`)}</div><span class="meta">${esc(l.phone)} · ${esc(byId('courses',l.courseId)?.name||'')} · ${t('src_'+l.source)} · ${fd(l.date)}</span>${l.note?`<span class="meta">${esc(l.note)}</span>`:''}<select data-lead="${l.id}" aria-label="${t('status')}">${opts(LSTAT,l.status,x=>t('l_'+x))}</select>${s!=='enrolled'&&s!=='lost'?`<button class="btn sm" style="margin-top:8px;width:100%" data-act="leadToStudent" data-id="${l.id}">${t('toStudent')} →</button>`:''}</div>`).join('')}</div>`}).join('')}</div>`;

VIEWS.students=()=>{
  const q=(P.q||'').toLowerCase(),f=P.f||'all';
  let list=DB.students.filter(s=>!q||(s.first+' '+s.last+' '+s.phone).toLowerCase().includes(q));
  if(f==='debt')list=list.filter(s=>stuBalance(s.id)<0);else if(f!=='all')list=list.filter(s=>stuStatus(s.id)===f);
  const rows=list.sort((a,b)=>a.last.localeCompare(b.last)).map(s=>{const st=stuStatus(s.id),a=attStats(s.id).pct,b=stuBalance(s.id),gs=enrOf(s.id).map(e=>byId('groups',e.groupId)?.name).join(', ');
    return `<tr class="click" data-stu="${s.id}">${td(t('first'),`<b>${esc(stuName(s))}</b>`)}${td(t('phone'),`<span class="num">${esc(s.phone)}</span>`)}${td(t('group'),esc(gs))}${td(t('status'),badge(st))}${td(t('attendance'),pc(a),1)}${td(t('balance'),`<span style="color:${b<0?COL.amber:'inherit'}">${b<0?money(b):b>0?'+'+money(b):'0'}</span>`,1)}</tr>`});
  const cnt=k=>k==='all'?DB.students.length:k==='debt'?DB.students.filter(s=>stuBalance(s.id)<0).length:DB.students.filter(s=>stuStatus(s.id)===k).length;
  return head('students','',`<button class="btn pri" data-act="newStudent">+ ${t('addStudent')}</button>`)+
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
  const ctrl=`<div class="tools">${grpSel('jg',gs,g.id)}<div class="chips">${['mark','overview'].map(k=>`<button class="chip ${tab===k?'on':''}" data-jt="${k}">${t(k)}</button>`).join('')}</div></div>`;
  if(tab==='overview'){
    const last=past.slice(-12),rows=groupEnr(g.id).map(e=>{const s=byId('students',e.studentId),av=avgGrade(e.studentId,g.id);return `<tr><td class="nm">${esc(stuName(s))}</td>${last.map(x=>{const v=DB.att[g.id+'|'+x+'|'+e.studentId],gr=DB.grades.find(q=>q.studentId===e.studentId&&q.groupId===g.id&&q.date===x),here=v==='p'||v==='l';return `<td><span class="cell ${here?'p':v?'a':''}" title="${fdy(x)}" style="${here&&gr?'background:'+gcol(gr.value)+';color:#06210f':''}">${here?(gr?gr.value:'✓'):v?'Н':''}</span></td>`}).join('')}<td class="num" style="padding-left:8px">${pc(attStats(e.studentId,g.id).pct)}</td><td class="num" style="padding-left:8px;color:${av==null?'inherit':gcol(av)}">${avgTxt(av)}</td></tr>`});
    return head('journal',t('journalSub'))+ctrl+`<div class="panel"><h2>${t('lastLessons')}</h2><p class="sub">${t('present')}: ${lang==='tj'?'хол ё':'балл или'} ✓ · Н ${t('absent')}</p><div style="overflow-x:auto"><table class="mx"><thead><tr><th></th>${last.map(x=>`<th>${pd(x).getDate()}.${pad(pd(x).getMonth()+1)}</th>`).join('')}<th>%</th><th>${t('avgGrade')}</th></tr></thead><tbody>${rows.join('')}</tbody></table></div></div>`;
  }
  const hw=hwForLesson(g,d),idx=all.indexOf(d)+1;
  const rows=es.map(e=>{const s=byId('students',e.studentId),k=g.id+'|'+d+'|'+e.studentId,v=DB.att[k],here=v==='p'||v==='l',gone=v==='a'||v==='e',gr=DB.grades.find(x=>x.studentId===e.studentId&&x.groupId===g.id&&x.date===d),sb=hw&&DB.subs.find(x=>x.hwId===hw.id&&x.studentId===e.studentId);
    const dis=future||gone?'disabled':'';
    return `<tr class="${gone?'off':''}">${td(t('student'),`<b>${esc(stuName(s))}</b>`)}
    ${td(t('mark'),`<div class="pa"><button class="p ${here?'on':''}" data-att="${k}" data-v="p" ${future?'disabled':''}>✓ ${t('present')}</button><button class="a ${gone?'on':''}" data-att="${k}" data-v="a" ${future?'disabled':''}>✕ ${t('absent')}</button></div>`)}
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
after.journal=()=>{$('#jg')?.addEventListener('change',e=>{P.jg=+e.target.value;P.jd=null;render()});$('#days .dchip.on')?.scrollIntoView({inline:'center',block:'nearest'})};

VIEWS.homework=()=>{
  const gs=myGroups();if(!gs.length)return head('homework')+`<div class="empty">${t('none')}</div>`;
  const g=gs.find(x=>x.id===P.hg)||gs[0];P.hg=g.id;
  const hs=DB.hw.filter(h=>h.groupId===g.id).sort((a,b)=>b.created.localeCompare(a.created)),act=groupEnr(g.id).filter(e=>e.status!=='dropped').length;
  const rows=hs.map(h=>{const sb=DB.subs.filter(s=>s.hwId===h.id);return `<tr class="click" data-hw="${h.id}">${td(t('title'),`<b>${esc(h.title)}</b>`)}${td(t('date'),fd(h.created))}${td(t('due'),`<span style="color:${h.due<TODAY?'var(--mute)':COL.lime}">${fd(h.due)}</span>`)}${td(t('submitted'),sb.length+' / '+act,1)}</tr>`});
  return head('homework',t('hwSub'),`<button class="btn pri" data-act="newHw">+ ${t('newHw')}</button>`)+
  `<div class="tools">${grpSel('hg',gs,g.id)}</div>`+
  tbl([t('title'),t('date'),t('due'),{l:t('submitted'),r:1}],rows);
};
after.homework=()=>{$('#hg')?.addEventListener('change',e=>{P.hg=+e.target.value;render()})};

VIEWS.schedule=()=>{
  const off=P.wo||0,base=pd(TODAY);base.setDate(base.getDate()-((base.getDay()+6)%7)+off*7);
  let gs=DB.groups;const fam=!!ME.studentId;
  if(ME.role==='teacher')gs=myGroups();
  if(fam){const ids=enrOf(ME.studentId).filter(e=>e.status==='active').map(e=>e.groupId);gs=gs.filter(g=>ids.includes(g.id))}
  const days=[...Array(7)].map((_,i)=>{const d=new Date(base);d.setDate(base.getDate()+i);return ds(d)});
  const summary=fam?`<div class="cards">${gs.map(g=>kpi(esc(courseOf(g).name)+' · '+esc(g.name),esc(g.time),g.days.map(d=>WDF[lang][d]).join(', ')+' · '+t('room')+' '+esc(g.room||'—'),courseOf(g).col)).join('')||`<div class="empty">${t('none')}</div>`}</div>`:'';
  return head('schedule',t('schedSub'),`<button class="btn sm" data-wo="-1">${t('prevW')}</button><button class="btn sm" data-wo="0">${t('today')}</button><button class="btn sm" data-wo="1">${t('nextW')}</button>`)+summary+
  `<div class="week">${days.map(d=>{const wd=pd(d).getDay(),ls=gs.filter(g=>g.days.includes(wd)&&d>=g.start&&d<=gEnd(g)).sort((a,b)=>a.time.localeCompare(b.time));
    return `<div class="day ${d===TODAY?'today':''}"><h3>${WDF[lang][wd]}, ${fd(d)}</h3>${ls.map(g=>`<div class="ses" style="border-left-color:${courseOf(g).col}"><b>${esc(g.time)}</b>${esc(g.name)} · ${esc(courseOf(g).name)}<br><span>${fam||ME.role==='teacher'?'':esc(byId('users',g.teacherId)?.name||'')+' · '}${t('room')} ${esc(g.room||'—')}</span></div>`).join('')}</div>`}).join('')}</div>`;
};

/* финансы: руководитель */
const payTable=per=>tbl([t('date'),t('student'),t('group'),t('method'),{l:t('sum'),r:1},''],DB.pays.filter(p=>inPeriod(p.date,per)).sort((a,b)=>b.date.localeCompare(a.date)).map(p=>`<tr>${td(t('date'),fd(p.date))}${td(t('student'),esc(stuName(byId('students',p.studentId))))}${td(t('group'),esc(byId('groups',p.groupId)?.name||'—'))}${td(t('method'),t('m_'+p.method))}${td(t('sum'),money(p.amount),1)}${td('',isDir()?editBtns(`data-act="newPay" data-pid="${p.id}"`,`data-del="pays:${p.id}"`):'',1)}</tr>`));
const debtTable=()=>tbl([t('student'),t('phone'),t('group'),t('due'),{l:t('debt'),r:1}],DB.enr.map(e=>({e,pi:payInfo(e)})).filter(x=>x.pi.state==='over').sort((a,b)=>b.pi.amount-a.pi.amount).map(({e,pi})=>`<tr class="click" data-stu="${e.studentId}">${td(t('student'),`<b>${esc(stuName(byId('students',e.studentId)))}</b>`)}${td(t('phone'),`<span class="num">${esc(byId('students',e.studentId)?.phone||'')}</span>`)}${td(t('group'),esc(pi.g.name))}${td(t('due'),t('overdueSince')+' '+fd(pi.date))}${td(t('debt'),`<span style="color:${COL.amber}">${money(pi.amount)}</span>`,1)}</tr>`));
VIEWS.finance=()=>{
  const mk=monthKeys(12).reverse(),per=P.per||ym(TODAY);
  const rev=sumPays(per),exp=sumExps(per);
  const cats=EXP_CATS.map(c=>({l:t('c_'+c),v:DB.exps.filter(e=>e.cat===c&&inPeriod(e.date,per)).reduce((a,e)=>a+e.amount,0),c:COL.coral})).filter(x=>x.v).sort((a,b)=>b.v-a.v).map(x=>({...x,f:money(x.v)}));
  const byC=DB.courses.map(c=>{const gs=DB.groups.filter(g=>g.courseId===c.id).map(g=>g.id),r=DB.pays.filter(p=>gs.includes(p.groupId)&&inPeriod(p.date,per)).reduce((a,p)=>a+p.amount,0),x=DB.exps.filter(p=>p.courseId===c.id&&inPeriod(p.date,per)).reduce((a,p)=>a+p.amount,0);return {l:c.name,r,x}});
  const tab=P.ft||'pay';
  return head('finance',t('finSub'),`<button class="btn pri" data-act="newPay">+ ${t('addPay')}</button><button class="btn" data-act="newExp">+ ${t('addExp')}</button>`)+
  `<div class="tools"><select class="gsel" id="per" aria-label="${t('period')}"><option value="all" ${per==='all'?'selected':''}>${t('allTime')}</option>${mk.map(k=>`<option value="${k}" ${k===per?'selected':''}>${fm(k)}</option>`).join('')}</select></div>
  <div class="cards">${kpi(t('revenue'),money(rev),'',COL.lime)}${kpi(t('expenses'),money(exp),'',COL.coral)}${kpi(t('profit'),money(rev-exp),rev?t('margin')+' '+pct(rev-exp,rev)+'%':'',rev-exp>=0?COL.mint:COL.coral)}${kpi(t('debts'),money(DB.enr.reduce((a,e)=>a+Math.max(0,enrDue(e)-enrPaid(e)),0)),'',COL.amber)}</div>
  <div class="g2"><div class="panel"><h2>${t('byCat')}</h2><p class="sub">${per==='all'?t('allTime'):fm(per)}</p>${cats.length?hbars(cats):`<p class="sub">${t('none')}</p>`}</div>
  <div class="panel"><h2>${t('byCourse')}</h2><p class="sub">${t('revenue')} − ${t('expenses').toLowerCase()}</p>${hbars(byC.map(c=>({l:c.l,v:Math.max(0,c.r-c.x),f:money(c.r-c.x),c:c.r-c.x>=0?COL.mint:COL.coral})))}</div></div>
  <div class="chips" style="margin-bottom:12px">${['pay','exp','debt'].map(k=>`<button class="chip ${tab===k?'on':''}" data-ft="${k}">${k==='pay'?t('payList'):k==='exp'?t('expList'):t('debtList')}</button>`).join('')}</div>`+
  (tab==='pay'?payTable(per):tab==='exp'?tbl([t('date'),t('category'),t('note'),t('course'),{l:t('sum'),r:1},''],DB.exps.filter(p=>inPeriod(p.date,per)).sort((a,b)=>b.date.localeCompare(a.date)).map(p=>`<tr>${td(t('date'),fd(p.date))}${td(t('category'),t('c_'+p.cat))}${td(t('note'),esc(p.note||''))}${td(t('course'),esc(byId('courses',p.courseId)?.name||'—'))}${td(t('sum'),money(p.amount),1)}${td('',editBtns(`data-act="newExp" data-id="${p.id}"`,`data-del="exps:${p.id}"`),1)}</tr>`)):debtTable());
};
after.finance=()=>{$('#per')?.addEventListener('change',e=>{P.per=e.target.value;render()})};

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
const staffKey=()=>{try{return localStorage.getItem('zihn-staff-key')||''}catch(e){return ''}};
let syncing=false,lastSync=null,syncErr='';
async function syncLeads(manual){
  if(!ONLINE||!staffKey()||!ME||!['director','admin'].includes(ME.role)||syncing)return null;
  syncing=true;syncErr='';
  try{
    const r=await fetch(CFG.supabaseUrl.replace(/\/$/,'')+'/rest/v1/rpc/get_leads',{method:'POST',headers:{apikey:CFG.supabaseKey,Authorization:'Bearer '+CFG.supabaseKey,'Content-Type':'application/json'},body:JSON.stringify({p_key:staffKey(),p_after:DB.leadSync||0})});
    if(!r.ok)throw new Error('HTTP '+r.status);
    const rows=await r.json();let n=0;
    for(const x of rows){if(DB.leads.some(l=>l.remoteId===x.id))continue;
      const c=DB.courses.find(c=>c.name===x.course);
      DB.leads.push({id:nid(),remoteId:x.id,name:x.name,phone:x.phone,courseId:c?c.id:null,source:'site',status:'new',date:ds(new Date(x.created_at)),note:[x.format,x.who==='Ребёнок'?(lang==='tj'?'барои фарзанд':'для ребёнка'):'',x.note].filter(Boolean).join(' · ')});n++;
      DB.leadSync=Math.max(DB.leadSync||0,x.id)}
    lastSync=new Date();if(n){saveDB();toast((lang==='tj'?'Аризаҳои нав аз сайт: ':'Новые заявки с сайта: ')+n)}else if(manual)toast(t('syncNone'));
    if(n||manual)render();return n;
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
  const list=tab==='apps'?DB.apps.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(a=>`<tr>${td(t('date'),fd(a.date))}${td(t('fullName'),`<b>${esc(a.name)}</b><br><span class="num" style="color:var(--mute)">${esc(a.phone)}</span>`)}${td(t('jobs'),esc(byId('jobs',a.jobId)?.title||'—'))}${td(t('note'),esc(a.about))}${td(t('cv'),`<span class="num">${esc(a.file||'—')}</span>`)}${td(t('status'),`<select class="gsel" data-app="${a.id}" aria-label="${t('status')}">${opts(['new','viewed','invited','rejected'],a.status,x=>({new:t('l_new'),viewed:lang==='tj'?'Дида шуд':'Просмотрен',invited:lang==='tj'?'Даъват шуд':'Приглашён',rejected:t('l_lost')})[x])}</select>`)}${td('',editBtns('',`data-del="apps:${a.id}"`),1)}</tr>`)
   :DB[tab].slice().sort((a,b)=>b.date.localeCompare(a.date)).map(n=>`<tr>${td(t('date'),fd(n.date))}${td(t('title'),`<b>${esc(n.title)}</b>`)}${td(t('text'),esc(n.text))}${td('',editBtns(`data-act="newContent" data-id="${n.id}"`,`data-del="${tab}:${n.id}"`),1)}</tr>`);
  return head('content',t('contentSub'),tab!=='apps'?`<button class="btn pri" data-act="newContent">+ ${tab==='news'?t('addNews'):t('addJob')}</button>`:'')+
  `<div class="chips" style="margin-bottom:12px">${['news','jobs','apps'].map(k=>`<button class="chip ${tab===k?'on':''}" data-ct="${k}">${t(k)} · ${DB[k].length}</button>`).join('')}</div>`+
  (tab==='apps'?tbl([t('date'),t('fullName'),t('jobs'),t('note'),t('cv'),t('status'),''],list):tbl([t('date'),t('title'),t('text'),''],list));
};

VIEWS.staff=()=>{
  const us=DB.users.filter(u=>!['student','parent'].includes(u.role));
  return head('staff',t('staffSub'),`<button class="btn pri" data-act="newUser">+ ${t('addUser')}</button>`)+
  `<div class="cards">${['director','admin','teacher'].map(r=>kpi(t('r_'+r),us.filter(u=>u.role===r).length,t('rd_'+r))).join('')}</div>`+
  tbl([t('fullName'),t('role'),t('login'),t('phone'),''],us.map(u=>`<tr>${td(t('fullName'),`<b>${esc(u.name)}</b>`)}${td(t('role'),`<span class="bd">${t('r_'+u.role)}</span>`)}${td(t('login'),`<span class="num">${esc(u.login)}</span>`)}${td(t('phone'),`<span class="num">${esc(u.phone||'')}</span>`)}${td('',`<span class="rowacts"><button class="btn sm wa" data-cred="${u.id}">${t('sendAccess')}</button><button class="btn sm" data-pw="${u.id}">${t('resetPass')}</button>${editBtns(`data-act="newUser" data-id="${u.id}"`,u.id!==ME.id?`data-del="users:${u.id}"`:'')}</span>`,1)}</tr>`));
};

VIEWS.settings=()=>`${head('settings',t('setSub'))}<div class="g2"><div class="panel"><h2>${t('myPass')}</h2><form id="myPw" novalidate><label for="cp">${t('curPass')}</label><input id="cp" type="password" required autocomplete="current-password"><label for="np">${t('newPass')}</label><input id="np" type="password" required autocomplete="new-password"><ul class="rules" id="rules">${['len','up','low','dig'].map(k=>`<li data-r="${k}">${t('pr_'+k)}</li>`).join('')}</ul><p class="err" id="pwErr"></p><div class="fa"><button class="btn pri">${t('save')}</button></div></form>
  <h2 style="margin-top:26px">${t('language')}</h2><div class="lang" style="margin-top:12px">${['tj','ru'].map(l=>`<button data-lang="${l}" class="${l===lang?'on':''}">${l.toUpperCase()}</button>`).join('')}</div></div>
  ${['director','admin'].includes(ME.role)?`<div class="panel"><h2>${t('syncH')}</h2><p class="sub">${ONLINE?t('syncOn'):t('syncOff')}</p>${ONLINE?`<form id="skf"><label for="skey">${t('staffKey')}</label><input id="skey" type="password" autocomplete="off" value="${esc(staffKey())}"><div class="fa"><button class="btn pri">${t('syncNow')}</button></div></form><p class="hint">${lastSync?t('syncLast')+': '+lastSync.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}):''}${syncErr?' · ⚠ '+esc(syncErr):''}</p>`:''}</div>`:''}
  ${isDir()?`<div class="panel"><h2>${t('backup')}</h2><p class="sub">${t('dataNote')}</p><div class="fa"><button class="btn" data-act="export">${t('exportJ')}</button><button class="btn" data-act="copyAll">${t('copyJ')}</button><label class="btn" style="margin:0">${t('importJ')}<input type="file" id="imp" accept=".json" hidden></label></div>
  <h2 style="margin-top:24px">${t('clearAll')}</h2><p class="sub">${t('clearHint')}</p><div class="fa"><button class="btn dan" data-act="clear">${t('clearAll')}</button><button class="btn" data-act="resetDemo">${t('resetDemo')}</button></div></div>`:''}</div>`;
after.settings=()=>{
  const np=$('#np'),upd=()=>{const r=passRules(np.value);document.querySelectorAll('#rules li').forEach(li=>li.classList.toggle('ok',r[li.dataset.r]))};
  np.addEventListener('input',upd);
  $('#myPw').addEventListener('submit',e=>{e.preventDefault();if($('#cp').value!==ME.pass){$('#pwErr').textContent=t('badCur');return}if(!passOK(np.value)){$('#pwErr').textContent=t('badNew');return}ME.pass=np.value;saveDB();toast(t('saved'));e.target.reset();upd();$('#pwErr').textContent=''});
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
  const hwP=`<div class="panel"><h2>${t('hwToDo')}</h2><div style="margin-top:12px">${hw.map(x=>`<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid var(--line)"><div><b>${esc(x.h.title)}</b><br><span style="font-size:13px;color:${x.h.due<TODAY?COL.coral:'var(--mute)'}">${t('due')}: ${fd(x.h.due)}</span></div><button class="btn sm pri" data-submit="${x.h.id}">${t('submit')}</button></div>`).join('')||`<p class="sub">${t('none')}</p>`}</div></div>`;
  return `<div class="top"><div><h1>${par?t('childOf')+': '+esc(stuName(s)):t('hello')+', '+esc(s.first)}</h1><p>${act.map(e=>{const g=byId('groups',e.groupId);return esc(courseOf(g).name+' · '+(g?.name||''))}).join(' · ')||'—'}${par?' · '+t('readOnly'):''}</p></div></div>
  <div class="cards">${kpi(t('myAtt'),pc(at.pct),'',at.pct>=85?COL.mint:COL.amber)}${kpi(t('myAbs'),at.a+at.e,'',at.a>3?COL.coral:'')}${kpi(t('myAvg'),avgTxt(avg),'',avg==null?'':gcol(avg))}${payK}</div>
  <div class="g3">${par?payP+lessonsP+gradesP:lessonsP+hwP+payP}</div>${par?'':`<div class="g2" style="margin-top:14px">${gradesP}</div>`}`;
};
VIEWS.mygrades=()=>{
  const sid=ME.studentId;
  return head('mygrades',t('scoreRule'))+(enrOf(sid).map(e=>{const g=byId('groups',e.groupId);if(!g)return '';const at=attStats(sid,g.id),av=avgGrade(sid,g.id);
    const rows=sessions(g).filter(d=>d>=e.date&&(!e.endDate||d<=e.endDate)).reverse().map(d=>{const v=DB.att[g.id+'|'+d+'|'+sid],here=v==='p'||v==='l',gr=DB.grades.find(x=>x.studentId===sid&&x.groupId===g.id&&x.date===d),hw=hwForLesson(g,d);
      return `<tr>${td(t('date'),WD[lang][pd(d).getDay()]+', '+fd(d))}${td(t('mark'),v?(here?`<span class="bd ok">✓ ${t('present')}</span>`:`<span class="bd out">✕ ${t('absent')}</span>`):'—')}${td(t('hwPart')+' / 50',gr?.hw??'—',1)}${td(t('actPart')+' / 50',gr?.act??'—',1)}${td(t('total')+' / 100',gr?`<b style="color:${gcol(gr.value)}">${gr.value}</b>`:'—',1)}</tr>`});
    return `<div class="panel" style="margin-bottom:14px"><div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px;align-items:center"><h2>${esc(courseOf(g).name)} · ${esc(g.name)}</h2>${badge(e.status)}</div>
    <div class="cards" style="margin:14px 0">${kpi(t('avgGrade'),avgTxt(av),'',av==null?'':gcol(av))}${kpi(t('attendance'),pc(at.pct))}${kpi(t('absences'),at.a+at.e,'',at.a>3?COL.coral:'')}</div>
    ${tbl([t('date'),t('mark'),{l:t('hwPart')+' / 50',r:1},{l:t('actPart')+' / 50',r:1},{l:t('total')+' / 100',r:1}],rows)}</div>`}).join('')||`<div class="empty">${t('none')}</div>`);
};
VIEWS.myhw=()=>{
  const sid=ME.studentId;
  const rows=hwFor(sid).map(({h,sub})=>{const st=sub?`<span class="bd ok">${t('hwDone')}</span>`:h.due<TODAY?`<span class="bd out">${t('hwLate')}</span>`:`<span class="bd warn">${t('hwOpen')}</span>`;
    return `<tr>${td(t('title'),`<b>${esc(h.title)}</b><br><span style="color:var(--mute);font-size:13px">${esc(h.desc)}</span>`)}${td(t('group'),esc(byId('groups',h.groupId)?.name))}${td(t('due'),fd(h.due))}${td(t('status'),st)}${td('',sub?`<button class="btn sm" data-mysub="${sub.id}">${t('open')}</button>`:`<button class="btn sm pri" data-submit="${h.id}">${t('submit')}</button>`,1)}</tr>`});
  return head('myhw')+tbl([t('title'),t('group'),t('due'),t('status'),''],rows);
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
function withPrices(e){const c=courseOf(byId('groups',e.groupId));e.p0=c.firstPrice||c.price;e.p=c.price;return e}
function newUserFor(name,role,phone,extra){const [f,...l]=String(name).trim().split(/\s+/);const u={id:nid(),login:makeLogin(f,l.join(' '),DB.users),pass:makePass(),role,name:String(name).trim(),phone,...extra};DB.users.push(u);return u}

/* файлы: ссылки и превью из IndexedDB */
async function hydrateFiles(root){
  for(const el of root.querySelectorAll('[data-fkey]')){
    try{const blob=await IDB.get(el.dataset.fkey);if(!blob)continue;const url=URL.createObjectURL(blob);
      if(el.tagName==='IMG')el.src=url;else{el.href=url;el.setAttribute('download',el.dataset.fname||'file')}}catch(e){}
  }
}
const fileTiles=files=>files&&files.length?`<div class="files">${files.map(f=>`<div class="fi">${/^image\//.test(f.type)?`<img data-fkey="${esc(f.key)}" alt="${esc(f.name)}">`:`<div class="ext">${esc((f.name.split('.').pop()||'').toUpperCase().slice(0,4))}</div>`}<b title="${esc(f.name)}">${esc(f.name)}</b><span>${fsize(f.size)}</span> · <a data-fkey="${esc(f.key)}" data-fname="${esc(f.name)}" href="#" target="_blank" rel="noopener">${t('open')}</a></div>`).join('')}</div>`:'';

const ACT={
 newStudent(btn,pre={}){
  const s=btn?.dataset?.id?byId('students',+btn.dataset.id):null,pu=s?byId('users',s.parentUserId):null;
  form((s?t('edit')+': '+esc(stuName(s)):'+ '+t('addStudent')),`<div class="f2">${inp('f1',t('first'),'text',s?.first||pre.first||'')}${inp('f2',t('last'),'text',s?.last||pre.last||'')}${inp('f7',t('patr'),'text',s?.patr||'',false,'placeholder="Рустамович"')}${inp('f3',t('phone'),'tel',s?.phone||pre.phone||'',true,'placeholder="+992"')}
   ${sel('f5',t('source'),opts(SRC,s?.source||pre.source||'insta',x=>t('src_'+x)))}${s?'':sel('f6',t('group'),groupOpts(pre.groupId))}</div>
   <div class="sec" style="margin-top:16px"><h3>${t('parent')}</h3><div class="f2">${inp('f8',t('parentName'),'text',pu?.name||'',false)}${inp('f4',t('parentPhone'),'tel',s?.parentPhone||'',false,'placeholder="+992"')}</div><p class="hint">${t('parentAuto')}</p></div>`,()=>{
    const data={first:fv('f1'),last:fv('f2'),patr:fv('f7'),phone:fv('f3'),parentPhone:fv('f4'),source:fv('f5')},pname=fv('f8');
    if(s){Object.assign(s,data);const su=byId('users',s.userId);if(su){su.name=s.first+' '+s.last;su.phone=s.phone}
      let p=byId('users',s.parentUserId);
      if(pname&&!p){p=newUserFor(pname,'parent',s.parentPhone,{studentId:s.id});s.parentUserId=p.id;return ()=>showCreds([p])}
      if(p){if(pname)p.name=pname;p.phone=s.parentPhone}return}
    const st={id:nid(),...data,created:TODAY};DB.students.push(st);
    const su=newUserFor(st.first+' '+st.last,'student',st.phone,{studentId:st.id});st.userId=su.id;
    let p=null;if(pname){p=newUserFor(pname,'parent',st.parentPhone,{studentId:st.id});st.parentUserId=p.id}
    if(+fv('f6'))DB.enr.push(withPrices({id:nid(),studentId:st.id,groupId:+fv('f6'),date:TODAY,status:'active'}));
    if(pre.leadId){const l=byId('leads',pre.leadId);if(l)l.status='enrolled'}
    return ()=>showCreds([su,p]);
  });
  const el=$('#f8');el.dataset.auto=pu?'0':'1';
  const auto=()=>{const f=fatherFrom(fv('f7'));if(f&&el.dataset.auto==='1')el.value=f+' '+maleLast(fv('f2'))};
  $('#f7').addEventListener('input',auto);$('#f2').addEventListener('input',auto);el.addEventListener('input',()=>{el.dataset.auto='0'});
 },
 stuCard(id){
  const s=byId('students',id);if(!s)return;const u=byId('users',s.userId),pu=byId('users',s.parentUserId),es=enrOf(id),pays=DB.pays.filter(p=>p.studentId===id).sort((a,b)=>b.date.localeCompare(a.date)),at=attStats(id),bal=stuBalance(id);
  modal(`<div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;padding-right:44px"><h2>${esc(stuName(s))}</h2><span class="rowacts"><button class="btn sm" data-act="newStudent" data-id="${id}">✎ ${t('edit')}</button>${isDir()?`<button class="btn sm dan" data-del="students:${id}">${t('del')}</button>`:''}</span></div>
  <p style="color:var(--mute);margin:0">${s.patr?esc(s.patr)+' · ':''}<span class="num">${esc(s.phone)}</span> · ${t('src_'+s.source)}</p>
  <div class="cards" style="margin:16px 0 0">${kpi(t('attendance'),pc(at.pct))}${kpi(t('absences'),at.a)}${kpi(t('avgGrade'),avgTxt(avgGrade(id)))}${kpi(t('balance'),money(bal),'',bal<0?COL.amber:COL.mint)}</div>
  <div class="sec"><h3>${t('enrollments')}</h3>${es.map(e=>{const g=byId('groups',e.groupId);if(!g)return '';const pi=payInfo(e);return `<div class="lc" style="display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;align-items:center"><div><b>${esc(g.name)} · ${esc(courseOf(g).name)}</b><span class="meta" style="margin:0">${fd(e.date)}${e.endDate?' – '+fd(e.endDate):''}${e.status==='dropped'?' · '+t('st_'+dropStage(e))+(e.reason?' · '+t('why_'+e.reason):''):''} · ${money(enrPaid(e))} / ${money(enrDue(e))}${pi.date&&pi.state!=='closed'?' · '+(pi.state==='over'?t('overdueSince'):t('payUntil'))+' '+fd(pi.date):''}</span></div><div style="display:flex;gap:6px;flex-wrap:wrap">${badge(e.status)}${payBadge(pi)}${e.status==='active'?`<button class="btn sm" data-ef="${e.id}">${t('markFin')}</button><button class="btn sm dan" data-ed="${e.id}">${t('markDrop')}</button>`:`<button class="btn sm" data-er="${e.id}">${t('restore')}</button>`}${isDir()?`<button class="btn sm dan" data-del="enr:${e.id}" aria-label="${t('del')}">×</button>`:''}</div></div>`}).join('')}
  <button class="btn sm" data-act="enrollMore" data-id="${id}">+ ${t('enroll')}</button></div>
  <div class="sec"><h3>${t('payments')}</h3>${pays.map(p=>`<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:6px 0;border-bottom:1px solid var(--line);font-size:14px"><span>${fd(p.date)} · ${esc(byId('groups',p.groupId)?.name||'')} · ${t('m_'+p.method)}</span><span style="display:flex;gap:8px;align-items:center"><b class="num">${money(p.amount)}</b>${isDir()?editBtns(`data-act="newPay" data-pid="${p.id}"`,`data-del="pays:${p.id}"`):''}</span></div>`).join('')||`<p class="sub">${t('none')}</p>`}<button class="btn sm pri" style="margin-top:10px" data-act="newPay" data-id="${id}">+ ${t('addPay')}</button></div>
  <div class="sec"><h3>${t('access')}</h3>${[u,pu].filter(Boolean).map(x=>`<div class="lc" style="display:flex;flex-wrap:wrap;gap:8px 20px;align-items:center;justify-content:space-between"><div><b>${esc(x.name)}</b><span class="meta" style="margin:0">${t('r_'+x.role)} · ${t('login2')}: <span class="num" style="color:var(--ink)">${esc(x.login)}</span>${x.phone?' · '+esc(x.phone):''}</span></div><span class="rowacts"><button class="btn sm wa" data-cred="${x.id}">${t('sendAccess')}</button><button class="btn sm" data-pw="${x.id}">${t('resetPass')}</button></span></div>`).join('')}${pu?'':`<p class="hint">${t('parentAuto')}</p>`}</div>`);
 },
 enrollMore(btn){const id=+btn.dataset.id;form(t('enroll'),sel('f1',t('group'),groupOpts()),()=>{if(!+fv('f1'))return false;DB.enr.push(withPrices({id:nid(),studentId:id,groupId:+fv('f1'),date:TODAY,status:'active'}));return ()=>ACT.stuCard(id)})},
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
 newExp(btn){const ed=btn?.dataset?.id?byId('exps',+btn.dataset.id):null;form((ed?t('edit'):'+ '+t('addExp')),`<div class="f2">${sel('x1',t('category'),opts(EXP_CATS,ed?.cat||'rent',x=>t('c_'+x)))}${inp('x2',t('sum'),'number',ed?.amount||'',true,'min="1" step="1"')}${inp('x3',t('date'),'date',ed?.date||TODAY)}${sel('x4',t('course'),`<option value="">—</option>`+DB.courses.map(c=>`<option value="${c.id}" ${c.id===ed?.courseId?'selected':''}>${esc(c.name)}</option>`).join(''))}</div>${inp('x5',t('note'),'text',ed?.note||'',false)}`,()=>{const x={cat:fv('x1'),amount:+fv('x2'),date:fv('x3'),courseId:fv('x4')?+fv('x4'):null,note:fv('x5')};if(ed)Object.assign(ed,x);else DB.exps.push({id:nid(),...x})})},
 newCourse(btn){const ed=btn?.dataset?.id?byId('courses',+btn.dataset.id):null;form((ed?t('edit'):'+ '+t('addCourse')),`<div class="f2">${inp('k1',t('course'),'text',ed?.name||'')}${sel('k2',t('cat'),opts(['ai','it'],ed?.cat||'ai',x=>x.toUpperCase()))}${inp('k3',t('months'),'number',ed?.months||1,true,'min="1" max="24"')}${inp('k4',t('price'),'number',ed?.price??'',true,'min="0" step="1"')}${inp('k6',t('firstPrice'),'number',ed?.firstPrice??'',false,'min="0" step="1"')}${inp('k5',t('color'),'color',ed?.col||'#c8f53b')}</div><p class="hint">${t('firstHint')}</p>`,()=>{const c={name:fv('k1'),cat:fv('k2'),months:+fv('k3'),price:+fv('k4'),firstPrice:fv('k6')?+fv('k6'):null,col:fv('k5')};if(ed)Object.assign(ed,c);else DB.courses.push({id:nid(),...c})})},
 newGroup(btn){
  const ed=btn?.dataset?.id?byId('groups',+btn.dataset.id):null,tch=DB.users.filter(u=>u.role==='teacher');
  form((ed?t('edit'):'+ '+t('newGroup')),`<div class="f2">${inp('g1',t('name'),'text',ed?.name||'',true,'placeholder="AI-03"')}${sel('g2',t('course'),DB.courses.map(c=>`<option value="${c.id}" ${c.id===ed?.courseId?'selected':''}>${esc(c.name)}</option>`).join(''))}${sel('g3',t('teacher'),tch.map(u=>`<option value="${u.id}" ${u.id===ed?.teacherId?'selected':''}>${esc(u.name)}</option>`).join(''))}${inp('g4',t('start'),'date',ed?.start||TODAY)}${inp('g5',t('time'),'time',ed?.time||'14:00')}${inp('g6',t('room'),'text',ed?.room||'101',false)}</div><label>${t('days')}</label><div class="chips" id="gdays">${[1,2,3,4,5,6,0].map(d=>`<button type="button" class="chip ${ed?.days.includes(d)?'on':''}" data-gd="${d}">${WD[lang][d]}</button>`).join('')}</div>`,()=>{
    const days=[...document.querySelectorAll('#gdays .chip.on')].map(b=>+b.dataset.gd);if(!days.length){$('#mfErr').textContent=t('days');return false}
    const g={name:fv('g1'),courseId:+fv('g2'),teacherId:+fv('g3'),start:fv('g4'),time:fv('g5'),room:fv('g6'),days};if(ed)Object.assign(ed,g);else DB.groups.push({id:nid(),...g});
  });
  $('#gdays').addEventListener('click',e=>{const b=e.target.closest('[data-gd]');if(b)b.classList.toggle('on')});
 },
 grpCard(id){
  const g=byId('groups',id),c=courseOf(g),es=groupEnr(id),teach=ME.role==='teacher';
  modal(`<div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;padding-right:44px"><h2>${esc(g.name)} · ${esc(c.name)}</h2>${isDir()?`<span class="rowacts"><button class="btn sm" data-act="newGroup" data-id="${id}">✎ ${t('edit')}</button><button class="btn sm dan" data-del="groups:${id}">${t('del')}</button></span>`:''}</div><p style="color:var(--mute);margin:0">${g.days.map(d=>WD[lang][d]).join(', ')} · ${esc(g.time)} · ${t('room')} ${esc(g.room||'—')}${teach?'':' · '+esc(byId('users',g.teacherId)?.name||'')} · ${fd(g.start)} – ${fd(gEnd(g))}</p>
  <div class="sec">${tbl([t('student'),t('status'),{l:t('attendance'),r:1},{l:t('avgGrade'),r:1}],es.map(e=>{const s=byId('students',e.studentId);if(!s)return '';return `<tr class="${teach?'':'click'}" ${teach?'':`data-stu="${s.id}"`}>${td(t('student'),`<b>${esc(stuName(s))}</b>`)}${td(t('status'),badge(e.status))}${td(t('attendance'),pc(attStats(s.id,id).pct),1)}${td(t('avgGrade'),avgTxt(avgGrade(s.id,id)),1)}</tr>`}).filter(Boolean))}</div>
  ${NAV[ME.role].includes('journal')?`<div class="fa"><a class="btn pri" href="#journal" data-jgo="${id}">${t('n_journal')} →</a></div>`:''}`);
 },
 newHw(){const g=P.hg||myGroups()[0]?.id;form('+ '+t('newHw'),`${sel('h0',t('group'),myGroups().map(x=>`<option value="${x.id}" ${x.id===g?'selected':''}>${esc(x.name)} · ${esc(courseOf(x).name)}</option>`).join(''))}${inp('h1',t('title'))}<label for="h2">${t('desc')}</label><textarea id="h2"></textarea>${inp('h3',t('due'),'date',addD(TODAY,5))}`,()=>{DB.hw.push({id:nid(),groupId:+fv('h0'),title:fv('h1'),desc:fv('h2'),created:TODAY,due:fv('h3')})})},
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
    try{for(const [i,f] of files.entries()){const key='s'+sub.id+'_'+i;await IDB.put(key,f);sub.files.push({key,name:f.name,size:f.size,type:f.type})}}catch(err){$('#sErr').textContent='⚠ '+(err&&err.message||'files');return}
    DB.subs.push(sub);saveDB();closeM();toast(t('hwDone'));render();
  });
 },
 mySub(id){const sb=byId('subs',id),h=byId('hw',sb.hwId);modal(`<h2>${esc(h.title)}</h2><p class="hint">${t('hwDone')}: ${fdy(sb.date)}${sb.grade!=null?' · '+t('checked')+': '+sb.grade+'/100':''}</p>${sb.text?`<div class="sec"><h3>${t('myAnswer')}</h3><p style="overflow-wrap:anywhere">${esc(sb.text)}</p></div>`:''}${sb.files?.length?`<div class="sec"><h3>${t('files')}</h3>${fileTiles(sb.files)}</div>`:''}<div class="fa"><button class="btn" data-close>${t('close')}</button></div>`);hydrateFiles($('#ovB'))},
 newLead(btn){const ed=btn?.dataset?.id?byId('leads',+btn.dataset.id):null;form((ed?t('edit'):'+ '+t('newLead')),`<div class="f2">${inp('l1',t('fullName'),'text',ed?.name||'')}${inp('l2',t('phone'),'tel',ed?.phone||'',true,'placeholder="+992"')}${sel('l3',t('course'),DB.courses.map(c=>`<option value="${c.id}" ${c.id===ed?.courseId?'selected':''}>${esc(c.name)}</option>`).join(''))}${sel('l4',t('source'),opts(SRC,ed?.source||'insta',x=>t('src_'+x)))}</div>${inp('l5',t('note'),'text',ed?.note||'',false)}`,()=>{const l={name:fv('l1'),phone:fv('l2'),courseId:+fv('l3'),source:fv('l4'),note:fv('l5')};if(ed)Object.assign(ed,l);else DB.leads.push({id:nid(),...l,status:'new',date:TODAY})})},
 leadToStudent(btn){const l=byId('leads',+btn.dataset.id),[first,...rest]=l.name.split(' ');const g=DB.groups.find(x=>x.courseId===l.courseId&&gEnd(x)>=TODAY);ACT.newStudent(null,{first,last:rest.join(' '),phone:l.phone,source:l.source,groupId:g?.id,leadId:l.id})},
 newContent(btn){const tab=P.ct||'news',ed=btn?.dataset?.id?byId(tab,+btn.dataset.id):null;form((ed?t('edit'):'+ '+(tab==='news'?t('addNews'):t('addJob'))),`${inp('c1',t('title'),'text',ed?.title||'')}<label for="c2">${t('text')}</label><textarea id="c2" required>${esc(ed?.text||'')}</textarea>`,()=>{const x={title:fv('c1'),text:fv('c2')};if(ed)Object.assign(ed,x);else DB[tab].push({id:nid(),date:TODAY,...x})})},
 newUser(btn){
  const ed=btn?.dataset?.id?byId('users',+btn.dataset.id):null;
  form((ed?t('edit'):'+ '+t('addUser')),`<div class="f2">${inp('u1',t('first'),'text',ed?ed.name.split(' ')[0]:'')}${inp('u6',t('last'),'text',ed?ed.name.split(' ').slice(1).join(' '):'')}${sel('u2',t('role'),opts(['teacher','admin','director'],ed?.role||'teacher',x=>t('r_'+x)))}${inp('u5',t('phone'),'tel',ed?.phone||'',false,'placeholder="+992"')}${inp('u3',t('login'),'text',ed?.login||'',true,'autocomplete="off" autocapitalize="none"')}${ed?'':inp('u4',t('pass'),'text',makePass(),true,'readonly')}</div><p class="hint" id="roleHint" style="color:var(--lime)"></p><p class="hint">${t('loginAuto')} ${ed?'':t('passAuto')}</p>`,()=>{
    const login=fv('u3').toLowerCase();if(DB.users.some(u=>u.login===login&&u!==ed)){$('#mfErr').textContent=t('loginTaken');return false}
    const x={name:(fv('u1')+' '+fv('u6')).trim(),role:fv('u2'),phone:fv('u5'),login};
    if(ed){Object.assign(ed,x);return}
    const u={id:nid(),...x,pass:fv('u4')};DB.users.push(u);return ()=>showCreds([u]);
  });
  const lg=$('#u3');let manual=!!ed;lg.addEventListener('input',()=>{manual=true});
  const auto=()=>{if(!manual)lg.value=makeLogin(fv('u1'),fv('u6'),DB.users)};$('#u1').addEventListener('input',auto);$('#u6').addEventListener('input',auto);
  const rh=()=>{$('#roleHint').textContent=t('rd_'+$('#u2').value)};$('#u2').addEventListener('change',rh);rh();
 },
 printReport(){const old=document.title;document.title=$('#paper .rt')?.textContent+' '+($('#paper .rp b')?.textContent||'');try{window.print()}catch(e){toast(rt('pdfHint'))}setTimeout(()=>{document.title=old},500)},
 allPresent(){const g=byId('groups',P.jg);groupEnr(g.id).filter(e=>e.date<=P.jd&&!(e.status==='dropped'&&e.endDate<P.jd)).forEach(e=>{const k=g.id+'|'+P.jd+'|'+e.studentId;if(!DB.att[k])DB.att[k]='p'});saveDB();render();toast(t('saved'))},
 export(){const blob=new Blob([JSON.stringify(DB,null,1)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='zihn-backup-'+TODAY+'.json';document.body.appendChild(a);a.click();a.remove()},
 async copyAll(){try{await navigator.clipboard.writeText(JSON.stringify(DB));toast(t('copied'))}catch(e){toast('✗')}},
 clear(){confirmDel(()=>{DB={seq:2000,demo:false,users:[{id:1,login:'rahbar',pass:DEMO_PASS,role:'director',name:'Руководитель Zihn',phone:''}],courses:DB.courses.map(c=>({...c})),groups:[],students:[],enr:[],att:{},grades:[],hw:[],subs:[],pays:[],exps:[],leads:[],news:DB.news,jobs:DB.jobs,apps:[]};ME=DB.users[0];try{localStorage.setItem('zihn-sys-me',1)}catch(e){}})},
 resetDemo(){DB=seed();saveDB();ME=DB.users.find(u=>u.login==='rahbar');try{localStorage.setItem('zihn-sys-me',ME.id)}catch(e){}render();toast(t('saved'))}
};

/* удаление: только руководитель */
function doDelete(kind,id){
  if(!isDir()||!DB[kind])return;
  confirmDel(()=>{
    if(kind==='students'){const s=byId('students',id);if(s)DB.users=DB.users.filter(u=>u.id!==s.userId&&u.id!==s.parentUserId);DB.enr=DB.enr.filter(e=>e.studentId!==id);DB.pays=DB.pays.filter(p=>p.studentId!==id);DB.grades=DB.grades.filter(g=>g.studentId!==id);DB.subs=DB.subs.filter(x=>x.studentId!==id);for(const k in DB.att)if(+k.split('|')[2]===id)delete DB.att[k]}
    if(kind==='groups'){DB.enr=DB.enr.filter(e=>e.groupId!==id);DB.hw=DB.hw.filter(h=>h.groupId!==id);for(const k in DB.att)if(+k.split('|')[0]===id)delete DB.att[k]}
    if(kind==='hw')DB.subs=DB.subs.filter(x=>x.hwId!==id);
    DB[kind]=DB[kind].filter(x=>x.id!==id);
  });
}

/* ================= СОБЫТИЯ ================= */
document.addEventListener('click',e=>{
  const b=e.target.closest('button,a,tr.click,[data-close]');if(!b)return;const d=b.dataset;
  if(b.matches('[data-close]')){closeM();return}
  if(d.lang){lang=d.lang;try{localStorage.setItem('zihn-lang',lang)}catch(x){}render();return}
  if(d.demo){const u=byId('users',+d.demo);$('#lg').value=u.login;$('#lp').value=u.pass;$('#loginForm').requestSubmit();return}
  if(d.act&&ACT[d.act]){ACT[d.act](b);return}
  if(d.del){const [k,i]=d.del.split(':');doDelete(k,+i);return}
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
  if(d.ct){P.ct=d.ct;render();return}
  if(d.wo!==undefined){P.wo=d.wo==='0'?0:(P.wo||0)+(+d.wo);render();return}
  if(d.att){const cur=DB.att[d.att],same=(d.v==='p'&&(cur==='p'||cur==='l'))||(d.v==='a'&&(cur==='a'||cur==='e'));if(same)delete DB.att[d.att];else DB.att[d.att]=d.v;
    if(d.v==='a'&&!same){const [g,dd,sid]=d.att.split('|');DB.grades=DB.grades.filter(x=>!(x.groupId===+g&&x.date===dd&&x.studentId===+sid))}saveDB();render();return}
  if(d.ef){const en=byId('enr',+d.ef);en.status='finished';en.endDate=TODAY;saveDB();render();ACT.stuCard(en.studentId);return}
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
$('#logout').addEventListener('click',()=>{ME=null;try{localStorage.removeItem('zihn-sys-me')}catch(e){}location.hash='';render()});
$('#loginForm').addEventListener('submit',e=>{e.preventDefault();if(login($('#lg').value,$('#lp').value)){$('#lerr').textContent='';location.hash='';render();syncLeads(false)}else $('#lerr').textContent=t('badLogin')});

/* ---------- экран входа ---------- */
let netOn=false;
function renderLogin(){
  const pick=r=>DB.users.find(u=>u.role===r&&(r==='student'||r==='parent'?u.demo:true));
  $('#demoBtns').innerHTML=DB.demo?['director','admin','teacher','student','parent'].map(r=>{const u=pick(r);return u?`<button type="button" class="chip" data-demo="${u.id}">${t('r_'+r)} · <span class="num">${esc(u.login)}</span></button>`:''}).join(''):'';
  $('.demo').hidden=!DB.demo;
  if(netOn)return;netOn=true;
  const cv=$('#lnet'),ctx=cv.getContext('2d'),RM=matchMedia('(prefers-reduced-motion:reduce)').matches;let W,H,N=[];
  const rs=()=>{W=cv.clientWidth;H=cv.clientHeight;const r=Math.min(devicePixelRatio||1,2);cv.width=W*r;cv.height=H*r;ctx.setTransform(r,0,0,r,0,0);N=Array.from({length:Math.round(W*H/9000)},()=>({x:Math.random()*W,y:Math.random()*H,vx:(Math.random()-.5)*.3,vy:(Math.random()-.5)*.3}))};
  const ro=new ResizeObserver(rs);ro.observe(cv);rs();
  const fr=()=>{if(!$('#loginView').hidden){ctx.clearRect(0,0,W,H);for(const a of N){if(!RM){a.x+=a.vx;a.y+=a.vy;if(a.x<0||a.x>W)a.vx*=-1;if(a.y<0||a.y>H)a.vy*=-1}}
    for(let i=0;i<N.length;i++)for(let j=i+1;j<N.length;j++){const a=N[i],b=N[j],dd=Math.hypot(a.x-b.x,a.y-b.y);if(dd<120){ctx.strokeStyle=`rgba(94,240,180,${(1-dd/120)*.3})`;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke()}}
    N.forEach((a,i)=>{ctx.fillStyle=i%7?'rgba(94,240,180,.8)':'#c8f53b';ctx.beginPath();ctx.arc(a.x,a.y,i%7?1.6:3,0,7);ctx.fill()})}if(!RM)requestAnimationFrame(fr)};
  fr();
}

boot();
}
