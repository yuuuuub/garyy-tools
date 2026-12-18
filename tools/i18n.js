(function(){
'use strict';

var STORAGE_KEY = 'garyy_lang';
var THEME_KEY = 'garyy_theme';
var SUPPORTED = ['zh-CN', 'en'];
var DEFAULT = 'zh-CN';

function getSaved(k){try{return localStorage.getItem(k)}catch(e){return null}}
function save(k,v){try{localStorage.setItem(k,v)}catch(e){}}
function detectLang(){
  var saved = getSaved(STORAGE_KEY);
  if (saved && SUPPORTED.indexOf(saved) >= 0) return saved;
  var nav = (navigator.language || navigator.userLanguage || '').toLowerCase();
  if (nav.indexOf('en') === 0) return 'en';
  return DEFAULT;
}

function detectTheme(){
  var saved = getSaved(THEME_KEY);
  if (saved) return saved;
  return window.matchMedia('(prefers-color-scheme:light)').matches ? 'light' : 'dark';
}

var currentLang = detectLang();

function applyTheme(theme){
  document.documentElement.setAttribute('data-theme', theme);
  save(THEME_KEY, theme);
}

document.documentElement.setAttribute('data-theme',detectTheme());

// 全局可访问性：恢复被各工具页 `outline:none` 移除的 focus 可见性
// 仅在键盘 focus 时显示（:focus-visible），鼠标点击不显示，避免视觉污染
(function(){
  var style = document.createElement('style');
  style.id = 'garyy-a11y-focus';
  style.textContent = [
    'a:focus-visible, button:focus-visible, input:focus-visible, textarea:focus-visible, select:focus-visible, [tabindex]:focus-visible, summary:focus-visible {',
    '  outline: 2px solid #58a6ff !important;',
    '  outline-offset: 2px !important;',
    '  border-radius: 4px;',
    '}',
    // 兼容旧浏览器：无 :focus-visible 时降级到 :focus，但鼠标点击也会显示
    'a:focus:not(:focus-visible), button:focus:not(:focus-visible), input:focus:not(:focus-visible), textarea:focus:not(:focus-visible) { outline: none !important; }',
    // 暗色主题用更亮的蓝
    '[data-theme="dark"] a:focus-visible, [data-theme="dark"] button:focus-visible, [data-theme="dark"] input:focus-visible, [data-theme="dark"] textarea:focus-visible { outline-color: #4493f8 !important; }'
  ].join('\n');
  (document.head || document.documentElement).appendChild(style);
})();

var COMMON = {
  '搜索': 'Search',
  '搜索工具...': 'Search tools...',
  '查看': 'View',
  '查看详情': 'View Details',
  '返回': 'Back',
  '返回首页': 'Back to Home',
  '首页': 'Home',
  '加载中': 'Loading',
  '正在加载': 'Loading...',
  '正在加载数据': 'Loading data',
  '正在加载实时数据': 'Loading live data',
  '正在加载...': 'Loading...',
  '加载失败': 'Load Failed',
  '重新加载': 'Retry',
  '重试': 'Retry',
  '刷新': 'Refresh',
  '关闭': 'Close',
  '确定': 'Confirm',
  '取消': 'Cancel',
  '保存': 'Save',
  '删除': 'Delete',
  '编辑': 'Edit',
  '重置': 'Reset',
  '提交': 'Submit',
  '复制': 'Copy',
  '复制成功': 'Copied',
  '已复制': 'Copied',
  '分享': 'Share',
  '下载': 'Download',
  '上传': 'Upload',
  '开始': 'Start',
  '停止': 'Stop',
  '暂停': 'Pause',
  '继续': 'Continue',
  '完成': 'Done',
  '成功': 'Success',
  '失败': 'Failed',
  '错误': 'Error',
  '提示': 'Hint',
  '暂无数据': 'No Data',
  '没有结果': 'No Results',
  '全部': 'All',
  '全选': 'Select All',
  '清空': 'Clear',
  '随机': 'Random',
  '推荐': 'Recommend',
  '今日': 'Today',
  '昨天': 'Yesterday',
  '明天': 'Tomorrow',
  '星期一': 'Monday',
  '星期二': 'Tuesday',
  '星期三': 'Wednesday',
  '星期四': 'Thursday',
  '星期五': 'Friday',
  '星期六': 'Saturday',
  '星期日': 'Sunday',
  '周日': 'Sun',
  '周六': 'Sat',
  '周一': 'Mon',
  '周二': 'Tue',
  '周三': 'Wed',
  '周四': 'Thu',
  '周五': 'Fri',
  '一月': 'January', '二月': 'February', '三月': 'March',
  '四月': 'April', '五月': 'May', '六月': 'June',
  '七月': 'July', '八月': 'August', '九月': 'September',
  '十月': 'October', '十一月': 'November', '十二月': 'December',
  '输入': 'Input',
  '请输入': 'Please enter',
  '选择': 'Select',
  '请选择': 'Please select',
  '结果': 'Result',
  '暂无': 'None',
  '数量': 'Qty',
  '价格': 'Price',
  '金额': 'Amount',
  '单位': 'Unit',
  '总计': 'Total',
  '小计': 'Subtotal',
  '说明': 'Info',
  '设置': 'Settings',
  '主题': 'Theme',
  '深色': 'Dark',
  '浅色': 'Light',
  '语言': 'Language',
  '中文': 'Chinese',
  '英文': 'English',
  '数据来源': 'Source',
  '实时数据': 'Live Data',
  '工具总数': 'Total Tools',
  '分类数量': 'Categories',
  '随机探索': 'Random',
  '搜索颜色名称（中文或英文）...': 'Search color name (Chinese or English)...',
  '搜索菜名或食材...': 'Search dish or ingredient...',
  '输入城市名，如 Beijing': 'Enter city name, e.g. Beijing',
  '输入城市名': 'Enter city name',
  '输入域名': 'Enter domain name',
  '输入IP地址': 'Enter IP address',
  '输入网址': 'Enter URL',
  '输入文本...': 'Enter text...',
  '输入要翻译的文本...': 'Enter text to translate...',
  '请输入中文姓名': 'Enter Chinese name',
  '请输入搜索关键词': 'Enter search keyword',
  '请输入要分析的文本': 'Enter text to analyze',
  '在此输入文本或网址链接...': 'Enter text or URL here...',
  '免费在线小工具，即开即用': 'free online tools, ready to use',
  '全部工具浏览器本地运行，数据不上传服务器': 'All tools run locally, no data uploaded',
  '个结果': 'results',
  '暂无该日期的历史记录': 'No records for this date',
  '数据加载失败': 'Data load failed',
  '检查网络连接': 'Check network',
  '上一页': 'Prev',
  '下一页': 'Next',
  '确认删除': 'Confirm Delete',
  '确认重置': 'Confirm Reset',
  '请输入内容': 'Enter content',
  '匹配结果': 'Matches',
  '共搜索到': 'Found',
  '日期': 'Date',
  '时间': 'Time',
  '选择日期': 'Pick date',
  '选择时间': 'Pick time',
  '历史记录': 'History',
  '收藏': 'Favorite',
  '随机推荐': 'Random Pick',
  '生成': 'Generate',
  '计算': 'Calculate',
  '天': 'days',
  '小时': 'hours',
  '分钟': 'mins',
  '秒': 'secs',
  '约': '~',
  '不限': 'Any',
  '其他': 'Other',
  '自定义': 'Custom',
  '默认': 'Default',
  '高级': 'Advanced',
  '帮助': 'Help',
  '关于': 'About',
  '真实数据': 'Live Data',
  '模拟数据': 'Demo Data',
  '再次搜索': 'Search Again',
  '暂无内容': 'No Content',
  '暂无结果': 'No Results',
  '查看更多': 'View More',
  '收起': 'Collapse',
  '展开': 'Expand',
  '复制链接': 'Copy Link',
  '在新窗口打开': 'Open in New Tab',
  '打印': 'Print',
  '全屏': 'Fullscreen',
  '退出全屏': 'Exit Fullscreen',
  '添加': 'Add',
  '修改': 'Modify',
  '更新': 'Update',
  '确认': 'Confirm',
  '取消收藏': 'Unfavorite',
  '已收藏': 'Favorited',
  '已添加': 'Added',
  '添加成功': 'Added',
  '修改成功': 'Updated',
  '删除成功': 'Deleted',
  '操作成功': 'Success',
  '操作失败': 'Failed',
  '网络错误': 'Network Error',
  '请求超时': 'Timeout',
  '服务器错误': 'Server Error',
  '未知错误': 'Unknown Error',
  '正在提交': 'Submitting...',
  '提交成功': 'Submitted',
  '提交失败': 'Submit Failed',
  '请输入搜索关键词': 'Enter search keyword',
  '无匹配结果': 'No matches',
  '共找到': 'Found',
  '点击复制': 'Click to copy',
  '手机号': 'Phone',
  '邮箱': 'Email',
  '密码': 'Password',
  '验证码': 'Verification Code',
  '登录': 'Login',
  '注册': 'Register',
  '退出': 'Logout',
  '我的': 'My',
  '个人信息': 'Profile',
  '消息': 'Messages',
  '通知': 'Notifications',
  '允许': 'Allow',
  '拒绝': 'Deny',
  '知道了': 'Got it',
  '了解更多': 'Learn More',
  '猜你喜欢': 'Recommended',
  '热门推荐': 'Popular',
  '最新': 'Latest',
  '最热': 'Hottest',
  '排行榜': 'Ranking',
  '评分': 'Rating',
  '评价': 'Review',
  '评论': 'Comment',
  '点赞': 'Like',
  '转发': 'Share',
  '举报': 'Report',
  '反馈': 'Feedback',
  '意见反馈': 'Feedback',
  '客服': 'Support',
  '常见问题': 'FAQ',
  '使用指南': 'Guide',
  '版本': 'Version',
  '更新日志': 'Changelog',
  '隐私政策': 'Privacy Policy',
  '用户协议': 'Terms of Service',
  '证书': 'Certificate',
  '凭证': 'Credential',
  '待定': 'TBD',
  '正在加载数据...': 'Loading data...',
  '小组赛': 'Group Stage',
  '淘汰赛': 'Knockout',
  '赛事信息': 'Info',
  '小组赛进行中': 'Group Stage',
  '淘汰赛进行中': 'Knockout Stage',
  '距开幕': 'Countdown',
  '倒计时': 'Countdown',
  '已结束': 'Ended',
  '参赛球队': 'Teams',
  '小组': 'Groups',
  '主办城市': 'Host Cities',
  '总场次': 'Matches',
  '赛事进度': 'Progress',
  '进球最多': 'Top Scorers',
  '防守最强': 'Best Defense',
  '1/16决赛': 'Round of 32',
  '1/8决赛': 'Round of 16',
  '1/4决赛': 'Quarterfinal',
  '半决赛': 'Semifinal',
  '季军赛': '3rd Place',
  '决赛': 'Final',
  '净胜球': 'GD',
  '积分': 'Pts',
  '赛': 'P',
  '胜': 'W',
  '平': 'D',
  '负': 'L',
  '进': 'GF',
  '失': 'GA',
  '净': 'GD',
  '分': 'Pts',
  '已晋级': 'Advanced',
  '刷新数据': 'Refresh',
  '数据每60秒自动刷新': 'Auto-refresh every 60s',
  '上次更新': 'Last updated',
  '淘汰赛数据暂未发布': 'Knockout data not available yet',
  '淘汰赛对阵数据暂不可用': 'Knockout matchups not available',
  '重新开始': 'Restart',
  '游乐场': 'Playground',
  '得分': 'Score',
  '显示答案': 'Show Answer',
  '将事件按时间顺序排列': 'Arrange events in chronological order',
  '点击正确的下一个事件': 'Click the correct next event',
  '已排对': 'Sorted',
  '分数': 'Points',
  '代码': 'Code',
  '新游戏': 'New Game',
  '例如': 'e.g.',
  '点击': 'Click',
  '再来一局': 'Play Again',
  '语法参考': 'Syntax Reference',
  '编辑器': 'Editor',
  '复制代码': 'Copy Code',
  '返回工具列表': 'Back to Tools',
  '下一题': 'Next Question',
  '暂无记录': 'No Records',
  '计划列表': 'Plan List',
  '暂无计划': 'No Plans',
  '添加计划': 'Add Plan',
  '创建计划': 'Create Plan',
  '开始游戏': 'Start Game',
  '备注': 'Notes',
  '已复制到剪贴板': 'Copied to clipboard',
  '输出': 'Output',
  '添加记录': 'Add Record',
  '困难': 'Hard',
  '速度': 'Speed',
  '运行': 'Run',
  '返回工具箱': 'Back to Toolbox',
  '用时': 'Time Used',
  '记录列表': 'Record List',
  '就绪': 'Ready',
  '中等': 'Medium',
  '模板': 'Template',
  '查询': 'Query',
  '切换暗色模式': 'Toggle Dark Mode',
  '排序': 'Sort',
  '按评分排序': 'Sort by Rating',
  '步数': 'Steps',
  '示例': 'Example',
  '行数': 'Lines',
  '导出': 'Export',
  '简单': 'Easy',
  '游戏结束': 'Game Over',
  '切换主题': 'Toggle Theme',
  '数据仅供参考': 'Data for reference only',
  '支持': 'Support',
  '将事件按时间顺序排列，点击正确的下一个事件': 'Arrange events in chronological order, click the correct next event',
  '语言在线编辑器，编写和运行': 'Online code editor, write and run',
  '复制结果': 'Copy Result',
  '格式化': 'Format',
  '方向键': 'Arrow Keys',
  '类型': 'Type',
  '基础语法': 'Basic Syntax',
  '已完成': 'Completed',
  '代码模板': 'Code Template',
  '在此输入': 'Enter here',
  '配置': 'Config',
  '名称': 'Name',
  '添加日志': 'Add Log',
  '详细描述': 'Detailed Description',
  '日志列表': 'Log List',
  '暂无日志': 'No Logs',
  '检查': 'Check',
  '撤销': 'Undo',
  '压缩': 'Compress',
  '开始测试': 'Start Test',
  '预览': 'Preview',
  '等级': 'Level',
  '使用': 'Use',
  '计算结果': 'Result',
  '安装': 'Install',
  '在线': 'Online',
  '选择模板': 'Select Template',
  '注意事项': 'Notes',
  '标题': 'Title',
  '分类': 'Category',
  '截止日期': 'Due Date',
  '名称排序': 'Sort by Name',
  '评分优先': 'Rating Priority',
  '找到': 'Found',
  '清除': 'Clear',
  '常用命令': 'Common Commands',
  '文件': 'File',
  '运行输出': 'Run Output',
  '查看输出': 'View Output',
  '操作': 'Action',
  '关卡': 'Level',
  '实时预览': 'Live Preview',
  '恭喜通关': 'Congratulations!',
  '列表': 'List',
  '重新测试': 'Retest',
  '请尝试调整搜索条件或筛选项': 'Please try adjusting search criteria or filters',
  '例如：': 'e.g.:',
  '最高': 'Highest',
  '确定删除': 'Confirm Delete',
  '请先': 'Please first',
  '已保存': 'Saved',
  '生成成功': 'Generated',
  '导入': 'Import',
  '导出': 'Export',
  '最小化': 'Minimize',
  '最大化': 'Maximize',
  '反选': 'Invert Selection',
  '展开全部': 'Expand All',
  '折叠全部': 'Collapse All',
  '上一步': 'Previous',
  '下一步': 'Next',
  '第': '#',
  '页': 'page',
  '共': 'Total',
  '条': 'items',
  '请选择文件': 'Select file',
  '拖拽到此处': 'Drag here',
  '支持的格式': 'Supported formats',
  '上传成功': 'Upload success',
  '上传失败': 'Upload failed',
  '格式化': 'Format',
  '预览': 'Preview',
  '新建': 'New',
  '排序': 'Sort',
  '筛选': 'Filter',
  '分组': 'Group',
  '展开': 'Expand',
  '折叠': 'Collapse',
  '中国': 'China',
  '美国': 'USA',
  '日本': 'Japan',
  '韩国': 'Korea',
  '英国': 'UK',
  '法国': 'France',
  '北京': 'Beijing',
  '上海': 'Shanghai',
  '广州': 'Guangzhou',
  '深圳': 'Shenzhen',
  '杭州': 'Hangzhou',
  '成都': 'Chengdu',
  '请输入内容': 'Enter content',
  '已复制到剪贴板': 'Copied to clipboard',
  '选择文件': 'Choose file',
  '上传文件': 'Upload file',
  '下载文件': 'Download file',
};

function translateText(text){
  return COMMON[text] || text;
}

function translateNode(node){
  if (!node) return;
  if (node.nodeType === 3){
    var text = node.textContent;
    var translated = translateText(text);
    if (translated !== text){
      node.textContent = translated;
    }
  } else if (node.nodeType === 1 && node.querySelectorAll){
    if (/^(SCRIPT|STYLE)$/i.test(node.tagName)) return;
    if (/^(INPUT|TEXTAREA)$/i.test(node.tagName)){
      var ph = node.getAttribute('placeholder');
      if (ph && COMMON[ph]) node.setAttribute('placeholder', COMMON[ph]);
      return;
    }
    if (node.getAttribute && node.getAttribute('data-i18n')){
      var key = node.getAttribute('data-i18n');
      if (COMMON[key]) node.textContent = COMMON[key];
      return;
    }
    var walker = document.createTreeWalker(node, 4, null, false);
    var n;
    while (n = walker.nextNode()){
      if (n.nodeType === 3){
        var t = n.textContent;
        var tr = translateText(t);
        if (tr !== t) n.textContent = tr;
      }
    }
  }
}

function scanAndTranslate(){
  if (currentLang === 'zh-CN') return;
  translateNode(document.body);
}

window.garyyTranslate = function(el){
  if (currentLang === 'zh-CN') return;
  translateNode(el || document.body);
};

var observer = null;
function startObserver(){
  if (observer) observer.disconnect();
  if (currentLang === 'zh-CN') return;
  observer = new MutationObserver(function(mutations){
    for (var i = 0; i < mutations.length; i++){
      var m = mutations[i];
      for (var j = 0; j < (m.addedNodes || []).length; j++){
        var node = m.addedNodes[j];
        if (node.nodeType === 1 && !/^(SCRIPT|STYLE)$/i.test(node.tagName)){
          translateNode(node);
        } else if (node.nodeType === 3){
          var text = node.textContent;
          var translated = translateText(text);
          if (translated !== text) node.textContent = translated;
        }
      }
    }
  });
  observer.observe(document.body, {childList: true, subtree: true});
}

function applyLang(lang){
  if (lang === currentLang) return;
  currentLang = lang;
  save(STORAGE_KEY, lang);
  document.documentElement.lang = lang;
  location.reload();
}

window.garyyApplyLang = applyLang;
window.garyyEsc = function(s){if(!s)return'';return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');};
window.garyyToast = function(msg, type){
  var t = document.createElement('div');
  t.style.cssText = 'position:fixed;top:20px;left:50%;transform:translateX(-50%);z-index:999999;padding:12px 24px;border-radius:10px;font-size:.9rem;font-weight:500;font-family:-apple-system,BlinkMacSystemFont,sans-serif;box-shadow:0 4px 20px rgba(0,0,0,.3);transition:opacity .3s;max-width:90vw;text-align:center;';
  if(type==='error'){t.style.background='#ef4444';t.style.color='#fff';}
  else if(type==='success'){t.style.background='#238636';t.style.color='#fff';}
  else{t.style.background='#1f2937';t.style.color='#e5e7eb';}
  t.textContent=msg;
  document.body.appendChild(t);
  setTimeout(function(){t.style.opacity='0';setTimeout(function(){t.remove()},300);},2500);
};


document.documentElement.lang = currentLang;
function mountUtilities(){
  if(currentLang==='en'){
    scanAndTranslate();
    startObserver();
  }
  var en=currentLang==='en';
  var menu=document.createElement('details');
  menu.id='garyy-utilities';
  var style=document.createElement('style');
  style.textContent=`
  #garyy-utilities{position:fixed;bottom:calc(12px + env(safe-area-inset-bottom));left:12px;z-index:99998;direction:ltr;text-align:left;margin:0;padding:0;border:0;background:none;font:14px/1.5 system-ui,sans-serif;color:#203e58}
  #garyy-utilities summary,#garyy-utilities section{list-style:none;padding:0;border:1px solid #ced2cd;border-radius:12px;box-shadow:0 3px 14px #16293916;background:#fffefa;color:#203e58}
  #garyy-utilities summary{display:grid;place-items:center;cursor:pointer;width:40px;height:40px;font:600 19px/1 system-ui}
  #garyy-utilities summary::-webkit-details-marker{display:none}
  #garyy-utilities section{position:absolute;bottom:48px;left:0;width:190px;max-height:calc(100dvh - 96px);overflow:auto;padding:6px;display:grid;gap:2px}
  #garyy-utilities :is(a,button){font:inherit;cursor:pointer;min-height:40px;width:auto;display:flex;align-items:center;justify-content:center;box-shadow:none;background:none;color:inherit;text-decoration:none;padding:4px;border:none;border-radius:6px;margin:0}
  #garyy-utilities :is(a,button):hover{background:#849bb526}
  #garyy-utilities aside{display:flex;align-items:center;justify-content:space-evenly;padding:2px 0;border-top:1px solid #8885;font-size:13px}
  #garyy-utilities aside button{min-width:36px}
  html[data-theme=dark] #garyy-utilities :is(section,summary){background:#192b3a;color:#f3ecde;border-color:#506473}
  @media(prefers-reduced-motion:reduce){html,body{scroll-behavior:auto!important}#btt{transition:none!important}}
  @media(max-width:600px){input:not([type=range],[type=radio],[type=checkbox]),textarea,select{max-width:100%;font-size:16px}}
  `;
  style.textContent+=`    @media(max-width:760px){
      .topbar,.toolbar,.main>.panel,.main>.right-panel,body:has(>.canvas-wrap) :is(.sidebar,.props,.canvas-wrap){box-sizing:border-box}
      .scale-row>div,.code-area{min-width:0}
      .scale-row{flex-wrap:wrap;gap:6px}
      .scale-row>div:last-child{flex-basis:100%!important}
      #compTable{overflow:auto}
      div:has(>#btnVega){flex-wrap:wrap}
      .container:has(>.main>.chart-wrap){flex-direction:column;height:auto}
      .container:has(>.main>.chart-wrap)>.sidebar{width:100%;max-height:45vh;box-sizing:border-box}
      body:has(.editor-container #editor){padding:0!important}
      .cmd-grid,.grid-2,.grid-3,.grid-4,.grid-5,.grid-6,.harmony-grid,.scene-card{grid-template-columns:minmax(0,1fr)}
      .grid-4,.grid-6{grid-template-columns:repeat(2,minmax(0,1fr))}
      .cmd-card,.grid-2>*,.grid-3>*,.grid-4>*,.stat-box,.input-wrap input,.editor-container,#editor,.search-box,.tab-btn,.card input,.card textarea{min-width:0}
      .cmd-card code,.stat-box,.api-path,.scale-preview-text,.card .num{overflow-wrap:anywhere}
      .input-wrap,.api-item,.btn-group,.tabs,.topbar,.stat-row,.bins,.scene-card>div{flex-wrap:wrap}
      .topbar,.toolbar{max-width:100%;overflow-x:auto}
      .toolbar button{flex-shrink:0}
      .api-item .btn-outline{width:auto!important}
      .card:has(>table),.report-preview,.card:has(.stat-box),.scale-preview-text{max-width:100%;overflow-x:auto}
      .report-preview{min-width:0}
      textarea,input:not([type=checkbox],[type=radio]){box-sizing:border-box}
      .bg-orb{display:none}
      .wheel-container{zoom:min(1,calc((100vw - 40px) / 380px))}
      body:has(.canvas-wrap>.canvas),body:has(.main>.right-panel){height:auto;overflow:auto}
      .main:has(>.right-panel){display:grid;height:auto;grid-template-columns:minmax(0,1fr)}
      .main:has(>.right-panel)>*{width:100%;min-width:0;overflow:auto;min-height:260px}
      .main:has(>.right-panel)>:is(.panel,.right-panel){min-height:0;max-height:28vh}
      .topbar:has(+.main>.right-panel){height:auto;padding-block:8px}
      body:has(>.canvas-wrap) :is(.sidebar,.props,.canvas-wrap){position:static;width:100%;height:30vh;overflow:auto;justify-content:flex-start}
      body:has(>.canvas-wrap){padding-top:56px;overflow:auto;height:auto}
      body:has(>.canvas-wrap) .canvas-wrap{height:55vh}
      .scene-card,.card>.grid-2,.grid-2:has(.report-preview){grid-template-columns:minmax(0,1fr)!important}
    }
`;
  document.head.appendChild(style);
  var toolsLabel=en?'Tool menu':'工具菜单';
  menu.innerHTML='<summary title="'+toolsLabel+'" aria-label="'+toolsLabel+'">···</summary><section><a href="/">'+(en?'Gary’s Tools · Home':'返回工具箱')+'</a></section>';
  var panel=menu.querySelector('section');
  function action(parent,text,click){
    var b=document.createElement('button');
    b.type='button';
    b.textContent=text;
    b.onclick=click;
    parent.appendChild(b);
    return b;
  }
  var lang=document.getElementById('lang-toggle');
  function swap(){applyLang(en?'zh-CN':'en')}
  if(lang){
    lang.textContent=en?'中文':'English';
    lang.addEventListener('click',swap);
  }else action(panel,en?'中文':'English',swap).id='garyy-lang-toggle';
  var theme=action(panel,'',function(){
    applyTheme(document.documentElement.dataset.theme==='dark'?'light':'dark');
    themeLabel();
  });
  theme.id='garyy-theme-btn';
  function themeLabel(){
    theme.textContent=document.documentElement.dataset.theme==='dark'?(en?'Light mode':'浅色模式'):(en?'Dark mode':'深色模式');
  }
  themeLabel();
  function feedback(){
    try{return JSON.parse(getSaved('garyy_feedback')||'{}')||{}}catch(e){return {}}
  }
  var path=location.pathname.replace('/tools/','').replace('/','');
  if(!feedback()[path]){
    var box=document.createElement('aside');
    box.id='garyy-feedback';
    box.textContent=en?'Helpful?':'有帮助吗？';
    panel.appendChild(box);
    window.garyyFeedback=function(score){
      var data=feedback();
      data[path]={score:score,time:Date.now()};
      save('garyy_feedback',JSON.stringify(data));
      box.textContent=en?'Thank you!':'谢谢反馈！';
    };
    action(box,en?'Yes':'有',function(){window.garyyFeedback(1)});
    action(box,en?'No':'无',function(){window.garyyFeedback(0)});
  }
  document.body.appendChild(menu);
  document.addEventListener('click',function(e){if(menu.open&&!menu.contains(e.target))menu.open=false});
  document.addEventListener('keydown',function(e){
    if(e.key==='Escape'&&menu.open){menu.open=false;menu.querySelector('summary').focus()}
  });
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mountUtilities,{once:true});
else mountUtilities();
})();
