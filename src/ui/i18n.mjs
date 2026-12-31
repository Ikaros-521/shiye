// One dictionary for the browser UI and the local Node processes. 简体中文 is the default.
export const normalize=s=>String(s??'').toLowerCase().startsWith('en')?'en':'zh'
const locales={en:'en-US',zh:'zh-CN'}
const dateFormats={
 en:{short:{month:'short',day:'numeric'},full:{year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}},
 zh:{short:{month:'numeric',day:'numeric'},full:{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}}
}
const flat=o=>Object.fromEntries(Object.entries(o).flatMap(([k,v])=>typeof v==='object'?Object.entries(flat(v)).map(([a,b])=>[k+'.'+a,b]):[[k,v]]))
export const messages={
 en:{
  app:{name:"Shiye",tagline:"AI chat archive",title:"Shiye · AI chat archive"},
  me:"Me",close:"Close",cancel:"Cancel",back:"Back",done:"Done",copied:"Copied",
  "time.unknown":"Time unknown",image:"[Image]",
  lang:{switch:"简体中文",current:"Language: English"},
  gravity:{file:"Import file",title:"Export for Antigravity",body:"Paste the Q&A or attach the extracted context.md to a new Antigravity conversation. Each ZIP also includes transcript.jsonl for reimport into Shiye.",zip:"Download Markdown and JSONL (.zip)"},
  error:{
   action:"The action failed. Please try again.",reopen:"The action failed. Please open Shiye again.",
   disconnected:"Connection lost. Double-click Shiye to open it again.",
   stale:"This running copy of Shiye does not support this action. Quit Shiye from the menu bar, then double-click Shiye and use the page it opens.",
   staleWin:"This running copy of Shiye does not support this action. Close the Shiye launcher window, start Shiye again and use the page it opens.",
   parse:"No conversations were recognized",noMessages:"No readable messages were found",noJson:"No conversation JSON file was found",
   noLocal:"No Codex, ZCode, WorkBuddy or Antigravity records were found on this computer yet. Finish a local conversation in one of them first.",
   noHstry:"The default hstry database was not found. Sync this computer directly or import an export package.",
   noGemini:"No Gemini Q&A was recognized. Choose the extension's JSON or a Takeout package that contains a Gemini activity JSON. HTML files and the extension package cannot be imported directly.",
   noGravity:"Choose an Antigravity transcript.jsonl, transcript_full.jsonl or ZIP containing those files.",
   noChats:"No usable Q&A was found. Check that the platform and file match, or unpack the ZIP and choose the conversation JSON.",
   unavailable:"This action is not available",generic:"Processing failed. Please check file permissions and free space, then try again.",
   removed:"This conversation was removed. Refresh the list.",duplicate:"The session was saved, but the next sync may include it again."
  },
  issue:{permission:"No read permission",moved:"The file was moved. Sync again",compressed:"The compressed file could not be read",read:"The file could not be read",incomplete:"The record is incomplete. Try again later"},
  groups:{plain:"Sessions",project:"Projects",aux:"Background records",note:"Includes AI-created sessions, subagent tasks, automations and previously saved internal reviews. These records are excluded from the default search."},
  category:{plain:"Session",untitled:"Untitled project"},
  aux:{review:"Internal review",automation:"Automation",agent:"AI-created session",subtask:"Subagent task"},
  nav:{
   all:"All conversations",scopes:"Conversation scopes",sources:"Sources",filterPlatform:"Filter by platform",sessionGroups:"Session groups",filterGroups:"Filter by session type and project",
   add:"Add conversations",syncDetails:"Last sync details",settings:"Data & settings",migration:"Backup & migration",location:"Storage location",
   sync:"Sync this computer",autoSyncing:"Auto-syncing",syncTitle:"Last sync {date}. Click to sync now",syncNow:"Click to sync now"
  },
  sync:{title:"Sync details",attention:"{n} files need attention",complete:"Sync complete",changed:"{added} added, {updated} updated",
   skipped:"Skipped {internal} internal reviews, {aborted} aborted empty sessions and {empty} records without messages. These do not count as failures.",
   failedFiles:"Files not imported",first25:" (first 25)",again:"Sync again"},
  tutorial:{sync:"How to sync?",export:"How to export?",aria:"{name} {text}"},
  choice:{last:"Last updated {date}",readLocal:"Reads the conversations stored on this computer",gemini:"Paste from the app, or JSON or ZIP",chatgpt:"ZIP or JSON",sync:"Sync now",import:"Import conversations",file:"Import file"},
  guide:{
   title:"Guide",topics:"Choose a guide",import:"Import {name}",docs:"Official documentation",download:"Download extension",
   troubleFile:"Can't find the option, or did the import fail?",troubleCodex:"No conversations found?",troubleExport:"What to check before restoring",
   signInGemini:"sign in to Gemini",openChatgpt:"Open ChatGPT",privacyPortal:"privacy portal",
   noteGemini:"The extension reads the question and answer text only after you click, and skips images and attachments. Next time, just repeat steps 3 and 4.",
   noteFile:"Shiye archives the question and answer text only. Keep the original package for images and attachments. When there are new conversations, export and import again.",
   chatgptExtra:"Each file can be up to 2 GB. If the archive is too large, unpack it and choose the JSON files.",
   extName:"Shiye · Gemini Export",extStart:"Start reading",extDownload:"Download JSON",
   gemini:{
    title:"Export Gemini conversations with the browser extension",
    s1t:"Download and unpack the extension",s1b:"Click “{button}” below and unpack <code>Shiye-Gemini.zip</code> to a permanent location. Keep the unpacked folder after installing.",
    s2t:"Load it in Chrome or Edge",s2b:"Type <code>chrome://extensions</code> or <code>edge://extensions</code> in the address bar. Turn on “Developer mode”, click “Load unpacked” and select the folder that contains <code>manifest.json</code>.",
    s3t:"Read the conversations",s3b:"In the same browser, {link} and make sure it is the same account as the Gemini app and that the conversations you need are visible on the web. Open “{ext}” from the extensions menu, click “{start}” and keep the page open.",
    s4t:"Download the JSON and come back to Shiye",s4b:"Check the conversation count and click “{download}”. Back here, click “{import}” and choose <code>gemini-conversations.json</code>.",
    trouble:"If no conversations are found, first check that the history is visible on the Gemini website. Use separate browser profiles for multiple accounts. If the web interface changes, the extension may not be able to read every conversation. When importing, choose the JSON generated by the extension, not the extension package."
   },
   chatgpt:{
    title:"Export your chats from ChatGPT",
    s1t:"Open Data controls",s1b:"{link}, sign in, click your avatar and open “Settings” → “Data controls”.",
    s2t:"Request the export",s2b:"Next to “Export data”, click “Export” and confirm. Preparing the file can take a few days, up to 7.",
    s3t:"Download the ZIP",s3b:"When the email or text arrives, open the download link with the same account you used to request the export. Links requested from Settings are valid for <b>24 hours</b> after you receive them.",
    s4t:"Import into Shiye",s4b:"Click “{import}” below and choose the whole ZIP, or unpack it and choose <code>conversations.json</code>. You can select several numbered conversation JSON files at once.",
    trouble:"Choose the conversation JSON; HTML files are for browsing only. Personal accounts can also request data from the {link}. For Business, Enterprise and other managed workspaces, contact your administrator."
   },
   codex:{
    title:"Sync Codex on this computer",
    s1t:"Use Codex on this computer first",s1b:"Make sure at least one Codex conversation has been saved on this computer. No export package is needed.",
    s2t:"Click “{sync}”",s2b:"Shiye reads the sessions and archived records on this computer. After syncing, click “{plain}” or a project name on the left; background tasks are listed under “{aux}”.",
    s3t:"Turn on auto-sync if you want it",s3b:"Open “{settings}” and tick “{auto}”. Shiye checks every 5 minutes while running and pauses when you quit.",
    trouble:"Click the details icon next to the sync button in the sidebar to see what was skipped and why. Records without a question and answer are skipped. Records from Shiye on another computer can be brought over with “{migration}”."
   },
   zcode:{
    title:"Read ZCode conversations on this computer",
    s1t:"Use ZCode on this computer first",s1b:"ZCode saves every task on this computer as you chat. No export package is needed.",
    s2t:"Click “{sync}”",s2b:"Shiye reads the tasks and forks of every project. Background subagent transcripts are skipped, as are tool calls and reminders; only your prompts and the replies are archived.",
    s3t:"Continue a conversation in ZCode",s3b:"Open a conversation, click “{continue}” and choose ZCode, then choose the project folder. Shiye adds a new task to ZCode; open the project in ZCode to see it.",
    trouble:"Click the details icon next to the sync button in the sidebar to see what was skipped and why. After a ZCode update, sync again. Records from Shiye on another computer can be brought over with “{migration}”."
   },
   antigravity:{
    title:"Import and export Antigravity conversations",
    s1t:"Sync local logs",s1b:"Click “{sync}” to read saved Q&A from ~/.gemini/antigravity/brain.",
    s2t:"Import files",s2b:"Select transcript.jsonl or transcript_full.jsonl from a session’s .system_generated/logs folder, or a ZIP of the logs.",
    s3t:"Continue in Antigravity",s3b:"Choose Antigravity under “{continue}”. Paste the Q&A into a new chat or attach context.md from the ZIP.",
    trouble:"Only readable logs are supported. Open the conversation in Antigravity and sync again after the response finishes."
   },
   workbuddy:{
    title:"Read WorkBuddy conversations on this computer",
    s1t:"Use WorkBuddy on this computer first",s1b:"WorkBuddy keeps each conversation on this computer after you send a message. No export package is needed.",
    s2t:"Click “{sync}”",s2b:"Shiye reads the conversations of every workspace. Scheduled automations, subagent transcripts, tool calls and thinking are skipped; only your prompts and the replies are archived.",
    s3t:"Continue a conversation in WorkBuddy",s3b:"Open a conversation, click “{continue}” and choose WorkBuddy, then choose the project folder. Shiye adds a new conversation to the WorkBuddy list of that workspace.",
    trouble:"Deleted conversations are not read. If the list looks incomplete, open WorkBuddy once so that it finishes saving, then sync again. Records from Shiye on another computer can be brought over with “{migration}”."
   },
   export:{
    name:"Export & migration",title:"Export conversations from Shiye or move the archive",
    s1t:"Continue a conversation",s1b:"For the Gemini app you can download a compatible ZIP or copy the Q&A into a new conversation. For Codex, ZCode, WorkBuddy or Claude Code, choose the project folder. Codex and Claude Code then open the same session in the app or terminal; ZCode and WorkBuddy list the copy in their apps. Original Codex sessions already on this computer can be opened directly.",
    s2t:"Save one conversation",s2b:"Open the conversation and click the export icon at the top right of the text. The browser downloads a readable Markdown file (.md).",
    s3t:"Export a platform or project in bulk",s3b:"Choose a source or project on the left, or search for a keyword. Click “{bulk}” at the top right, check the count and download the ZIP. Only conversations in the current filter are exported.",
    s4t:"Export a full backup when changing computers",s4b:"On the original computer, click “{migration}” → “{export}”. Bring the <code>.shiye</code> file to the new computer, open Shiye, and click “{restore}” or “{migration}”, then choose the file and check the preview.",
    trouble:"Use the .shiye file to move computers. Restoring replaces the records and settings on the new computer; if an archive exists there, a copy is saved first. The backup contains the full conversation text, is not encrypted, and should be kept safe."
   }
  },
  reader:{
   back:"Back to list",unfavorite:"Remove from favorites",favorite:"Add to favorites",copyAll:"Copy all",exportOne:"Export this conversation",continue:"Continue session",
   messages:"{n} messages",copyMessage:"Copy this message",prev:"Previous match",next:"Next match",matches:"Matches {i} of {n}",pick:"Select a conversation to read it here",
   favorited:"Added to favorites",unfavorited:"Removed from favorites"
  },
  gemini:{
   importTitle:"Import Gemini app conversations",paste:"Paste from the app",
   pasteBody:"Copy questions and answers from the desktop or mobile app and paste them here, one round at a time. Only the text you enter is saved.",pasteButton:"Paste Q&A",
   bulkTitle:"Import in bulk from the same Google account",guideLink:"extension guide",
   bulkBody:"Confirm on the web that the app's conversations are visible, then export the JSON as shown in the {guide} to keep every round.",
   bulkTakeout:"You can also export Gemini app activity from {link} in JSON format. MyActivity.json and a ZIP containing it are supported. Each activity is archived separately.",takeout:"Google Takeout",
   choose:"Choose JSON or ZIP",pasteTitle:"Paste Gemini Q&A",
   pasteNote:"Fill in the rounds in time order; you can add several. Shiye uses the first question as the title and records the import time.",
   round:"Round {n}",question:"Paste the question",answer:"Paste the answer",addRound:"Add next round",importInto:"Import into Shiye",both:"Please fill in both the question and the answer.",
   exportTitle:"Import into the Gemini app",scopeTitle:"The {n} conversations in the current filter",
   exportBody:"Shiye builds a ChatGPT-compatible ZIP on this computer with titles, text and timestamps. The file is not encrypted and has no attachments. Shiye never uploads it for you.",
   downloadZip:"Download Gemini import package",confirmTitle:"Confirm the import in Gemini",
   confirmBody:"Open {link}, check that it is your personal Google account, and add the ZIP under “Import chats” without unpacking it. Afterwards, find the conversations in the app for the same account.",
   importPage:"the Gemini import page",googleNotes:"Google's notes",
   limits:"Account and region restrictions apply, and the package may not be recognized. Uploading again may overwrite conversations that were already imported. {link}",
   chatDirectly:"Or keep chatting right away",chatDirectlyBody:"Copy the Q&A, paste it into a new Gemini conversation, check it and send.",
   copyQA:"Copy Q&A",openApp:"Open Gemini app",web:"Web",zipReady:"ZIP ready. Select the downloaded file in Gemini yourself.",building:"Building the import package…",qaCopied:"Q&A copied",
   clipboard:"The following is a past conversation, for reference only. Please wait for my new question.\n\n",incomplete:"The conversation is incomplete, so the Gemini import package cannot be created."
  },
  session:{
   title:"Continue session",openOriginal:"Open the original session in the Codex app",copyTitle:"Create a session copy",targets:"Target tool",
   body:"Saves the Q&A text as a new local session and keeps the original conversation. Tool calls, attachments and project files are not carried over. Continue only in trusted projects.",
   chooseFolder:"Choose project folder",projectFolder:"Project folder",create:"Create session",rechoose:"Choose again",picking:"Choose a project in the system window…",creating:"Creating the session…",created:"{name} session created",
   codexSame:"The desktop app and the terminal can open the same local session.",claudeOpen:"Open this project in Claude Code, or run the command below in the project's terminal.",
   zcodeOpen:"Shiye added a new task to ZCode. Open this project folder in ZCode to find it; if it does not appear, restart ZCode.",
   workbuddyOpen:"Shiye added a new conversation to WorkBuddy for this workspace. Reopen WorkBuddy to find it; if it does not appear, restart WorkBuddy.",
   openCodex:"Open in the Codex app",terminalCommand:"Terminal command",showFile:"Show the session file location",copyCommand:"Copy command",continueTerminal:"Continue in terminal",
   commandCopied:"Resume command copied.",openingTerminal:"Opening the terminal…",terminalOpened:"The terminal was asked to open. If it says the command is not found, install the {name} command-line tool first.",
   openingCodex:"Opening the Codex app…",codexOriginal:"The Codex app was asked to open the original session.",
   codexNew:"The Codex app was asked to open the new session. If it does not appear, click “{terminal}”.",
   changed:"The project location has changed.",projectInvalid:"The project folder is not available. Please choose it again.",chooseTarget:"Please choose a target tool.",
   projectChanged:"The project location has changed. Please choose it again.",noUserMessage:"This conversation has no valid user message, so a session cannot be created.",
   toolMissing:"{name} has not saved any conversations on this computer yet. Finish a conversation in {name} first, then choose the folder again.",
   projectFailed:"Could not register the desktop project. Add the selected folder in Codex.",
   indexFailed:"Could not register the session in Codex. Check the Codex database and retry.",noIndex:"Codex has no local index yet. Use the resume command to open the file.",
   saveFailed:"The session could not be saved. Check the session directory permissions and disk space of the target tool."
  },
  migration:{
   title:"Backup & migration",exportTitle:"Export a full backup",
   exportBody:"Includes all {stored} records, {stars} favorites, {projects} projects and sync settings. The backup contains the full conversation text, is not encrypted, and should be kept safe.",
   export:"Export backup",restoreTitle:"Restore on this computer",
   restoreBody:"Choose a .shiye file exported by Shiye. Preview it before confirming; the storage location on this computer stays the same after restoring.",
   chooseBackup:"Choose backup file",packing:"Packing and checking all records…",backupReady:"Backup ready. Check your browser's downloads to confirm it was saved.",checking:"Checking the backup file…",
   confirmTitle:"Confirm restore",backupTime:"Backup time {date}",conversations:"Conversations",aux:"Background records",favorites:"Favorites",projects:"Projects",autoSync:"Auto-sync",on:"On",off:"Off",
   replaceBody:"Restoring replaces the {n} records and settings currently on this computer. Shiye first saves a pre-restore backup in the current archive folder.",
   freshBody:"Restoring writes all records and settings from the backup to this computer.",autoNote:" After restoring, the Codex, ZCode, WorkBuddy and Antigravity records on this computer are read automatically.",
   replace:"Replace and restore",confirm:"Restore",restoring:"Restoring, keep Shiye running…",doneTitle:"Restore complete",
   doneBody:"Restored {stored} records, {stars} favorites and {projects} projects.",previous:"Backup before restore",view:"View conversations",preRestoreFile:"Shiye-before-restore-"
  },
  backup:{tooLarge:"The archive exceeds the current backup capacity. Contact the maintainers.",version:"This version cannot read this backup. Please use a newer Shiye.",
   invalid:"The backup is incomplete or malformed. Please use a .shiye file exported by Shiye.",writeFailed:"Could not write. Check disk space and permissions.",
   changed:"The file has changed. Please choose and confirm the backup again.",preFailed:"The pre-restore backup could not be saved, so the restore was cancelled. Check the archive folder and free space."},
  unit:{records:"{n} records",projects:"{n} projects"},
  settings:{
   title:"Data & settings",location:"Storage location",openFolder:"Open folder",reveal:"Show in Finder",change:"Change location…",reconnect:"Reconnect",
   auto:"Auto-sync this computer",autoHint:"Checks this computer for new conversations every 5 minutes while Shiye is running.",
   existing:"Import from an existing hstry library",existingHint:"Copies conversations into Shiye and keeps the original library.",import:"Import",
   unavailable:"The archive cannot be opened right now. Check the storage device and file permissions, then try again after reconnecting.",
   info:"{n} records · Favorites and sync settings are stored in this file too. Exported files are saved by the browser.",pickFolder:"Choose a folder in the system window.",
   autoOn:"Auto-sync every 5 minutes is on",autoOff:"Auto-sync paused",changeTitle:"Change storage location",current:"Current location",new:"New location",
   moveBody:"Shiye copies the existing conversations, favorites and settings, and switches to the new location only after checking it. The original file is kept as a copy of the switch.",
   moveHint:"Choose a private folder on this computer. Do not let several devices write to the same archive at the same time.",
   confirmChange:"Confirm change",moving:"Copying and checking, keep Shiye running…",moved:"Location changed and verified, {n} conversations in total. The original file was kept.",back:"Back to settings"
  },
  process:{
   syncing:"Syncing Codex, ZCode, WorkBuddy and Antigravity conversations on this computer…",importing:"Importing {name} · {i} / {n}",importingLibrary:"Importing the existing library…",
   syncDone:"Sync complete, {added} added, {updated} updated",syncLatest:"Local conversations are up to date",importPartial:"{added} added, {updated} updated, {failed} not imported.",
   latest:"Already up to date",failedSuffix:", {n} could not be imported. Please check the files.",opening:"The archive is opening, please wait.",viewGuide:"View guide"
  },
  welcome:{title:"Keep your AI conversations together",body:"Paste or import Gemini files, import ChatGPT exports, or sync Codex, ZCode, WorkBuddy and Antigravity directly.",guide:"Import and export guide",restore:"Restore from backup"},
  add:{title:"Add conversations",hint:"First time here? Open the guide next to a platform and follow the steps to get the files."},
  empty:{
   noMatch:"No matching conversations",noFavorites:"No favorites yet",noBucket:"No {label} yet",noSource:"No {name} conversations yet",shorter:"Try a shorter keyword.",
   syncHint:"Sync to check for new conversations.",starHint:"Click the star at the top of a conversation to add it here.",codexHint:"Click the button below to read the records on this computer.",
   geminiHint:"Export conversations with the Shiye browser extension, then choose the JSON file it generated.",exportHint:"Export your chats from {name} first, then import the ZIP or JSON file.",
   clear:"Clear search",browseAll:"Browse all conversations"
  },
  batch:{projects:"Each destination folder becomes one Codex project. Choose separate folders to keep projects separate. Quit Codex before importing and reopen it afterwards to prevent stale sidebar data from overwriting the project list.",title:"Import into another tool",scope:"Select projects or individual conversations in the current filter. Conversations from the destination are excluded.",all:"Select all matching conversations",next:"Next",empty:"No eligible conversations",plain:"No project",count:"{n} of {total} selected",skip:"Skip unchanged conversations previously copied in bulk to the same folder and tool.",folder:"Choose default folder",back:"Back",start:"Import {n}",progress:"Processed {n} of {total}",result:"Created {n} · Skipped {skipped} · Failed {failed}"},
  bulk:{title:"Export {n} conversations",body:"Saves each conversation in the current scope as a Markdown file, packed into a ZIP. To move to another computer and keep favorites and settings, use “{migration}”.",guide:"View the export and migration guide",toGemini:"Import into the Gemini app",download:"Download ZIP"},
  download:{preparing:"Preparing files…",ready:"File ready. Check your browser's downloads"},
  copy:{pathCopied:"Path copied"},
  file:{backup:"Shiye-backup-",conversations:"Shiye-conversations.zip",geminiZip:"Gemini-chats-",markdown:"conversation.md",exportDir:"Shiye-export-"},
  panels:{nav:"sidebar",list:"conversation list",reader:"reading pane",collapse:"Hide {label}",expand:"Show {label}",pixels:"{n} px",unsaved:"The layout could not be saved; it still applies for this session."},
  header:{menu:"Open sidebar",panes:"Show or hide panes",guide:"Guide",bulk:"Bulk import / export"},
  search:{placeholder:"Search titles or conversation content"},
  divider:{nav:"Resize sidebar",navTitle:"Drag to resize the sidebar. Double-click to restore the default width.",list:"Resize conversation list",listTitle:"Drag to resize the conversation list. Double-click to restore the default width."},
  list:{sortNewest:"Newest first",sortOldest:"Oldest first",more:"Load more conversations"},
  favorites:{title:"Favorites"},
  preview:{copyPath:"Click to copy the path",table:"Table",task:"Task state"},
  server:{
   pickBusy:"Finish the folder selection that is already open first.",pickFailed:"The folder selection window could not be opened. Please try again.",
   engineFailed:"The task did not finish. Check free disk space or import the files in smaller batches.",engineUnreadable:"Could not read the result. Please open Shiye again.",
   auth:"Please double-click Shiye to open the local archive again.",busy:"Conversations are being updated. Please try again shortly.",backupInvalid:"Please choose a valid Shiye backup file.",
   sourceFirst:"Please choose a platform first.",tooLarge:"Please unpack the archive and choose conversation files no larger than 2 GB.",inputTooLong:"Input too long",
   sessionExpired:"The session choice has expired. Use the command below to continue in the terminal.",rechooseProject:"Please choose the project folder again.",
   runCommand:"Please run the command below in the project directory.",terminalFailed:"The terminal could not be opened. Copy the command and run it in the project directory.",
   codexUnavailable:"The Codex app could not be opened. Make sure the desktop app is installed and allowed to open codex:// links.",
   revealFailed:"The folder could not be opened. Check that the disk is connected.",choiceExpired:"The choice has expired. Please choose the folder again.",
   nothingToExport:"There are no conversations to export.",zipFailed:"The ZIP could not be created.",generic:"The request failed. Please check the files and try again.",requestFailed:"The request failed. Please open Shiye again.",
   consoleStarted:"Shiye is running. Close this window to quit.",consoleOpen:"Open this address in your browser:"
  },
  storage:{
   missing:"The archive cannot be opened. Reconnect the storage device, check the file location and read/write permissions, then try again.",
   configUnreadable:"The storage settings cannot be read. Check storage.json in the ShiyeDesk folder.",chooseFolder:"Please choose a folder.",
   exists:"An archive with the same name already exists here. To avoid overwriting it, create a new folder.",sameFolder:"This folder is already in use.",
   notWritable:"The selected folder cannot be written to. Check the permissions or choose another location.",moved:"The original storage location has changed or is unavailable. Please choose again.",
   folderChanged:"The folder has changed. Please choose again.",verifyFailed:"The new archive failed verification. The original location is still in use.",
   moveFailed:"The location could not be switched. Check the folder permissions and free space. The original archive has been kept."
  },
  codex:{indexWarning:"The full Codex project list cannot be read right now. Sync again later.",originalMissing:"The original session to open was not found on this computer. Choose the project folder to create a new session copy.",invalidId:"Invalid Codex session ID."},
  zcode:{indexWarning:"ZCode's session store could not be read. Update Shiye or ZCode, then sync again."},
  win:{pickProject:"Choose the project folder to continue working in",pickStorage:"Choose the storage location for Shiye"}
 },
 zh:{
  app:{name:"拾页",tagline:"对话档案",title:"拾页 · AI 对话档案"},
  me:"我",close:"关闭",cancel:"取消",back:"返回",done:"完成",copied:"已复制",
  "time.unknown":"时间未知",image:"[图片]",
  lang:{switch:"English",current:"语言：简体中文"},
  gravity:{file:"导入文件",title:"导出到 Antigravity",body:"在反重力新对话中粘贴问答，或将解压后的 context.md 作为上下文添加。每条会话还附带 transcript.jsonl，可回导至拾页。",zip:"下载 Markdown 和 JSONL（ZIP）"},
  error:{
   action:"操作失败，请重试。",reopen:"操作失败，请重新打开拾页。",disconnected:"连接已中断，请双击拾页重新打开。",
   stale:"当前服务不支持这个操作。请从菜单栏退出拾页，再双击拾页并使用新打开的页面。",
   staleWin:"当前服务不支持这个操作。请关闭拾页启动窗口，重新启动拾页并使用新打开的页面。",
   parse:"未识别到对话",noMessages:"找不到可读的消息",noJson:"找不到对话 JSON 文件",
   noLocal:"这台电脑上还没有找到 Codex、ZCode、WorkBuddy 或 Antigravity 的记录。请先在其中一个工具完成一次本地对话。",
   noHstry:"未找到原有 hstry 默认数据库。请直接同步本机会话或导入导出包。",
   noGemini:"未识别到 Gemini 问答。请选择插件 JSON 或包含 Gemini 活动 JSON 的 Takeout 包。HTML 和插件安装包不能直接导入。",
   noGravity:"请选择 Antigravity 的 transcript.jsonl、transcript_full.jsonl 或包含这些文件的 ZIP。",
   noChats:"未找到可用的问答。请确认平台和文件对应，或将 ZIP 解压后选择对话 JSON。",
   unavailable:"操作不可用",generic:"处理失败，请检查文件权限和可用空间后重试。",
   removed:"对话已移除，请刷新列表。",duplicate:"会话已保存，但下次同步可能会重复收录。"
  },
  issue:{permission:"没有读取权限",moved:"文件已移动，请重新同步",compressed:"压缩文件读取失败",read:"文件读取失败",incomplete:"记录格式不完整，请稍后重试"},
  groups:{plain:"普通会话",project:"项目会话",aux:"辅助记录",note:"包括 AI 创建的会话、子任务、自动任务和以前保存的内部审核。默认搜索不含这些记录。"},
  category:{plain:"普通会话",untitled:"未命名项目"},
  aux:{review:"内部审核",automation:"自动任务",agent:"AI 创建的会话",subtask:"子任务"},
  nav:{
   all:"全部对话",scopes:"对话范围",sources:"对话来源",filterPlatform:"按平台筛选",sessionGroups:"会话分类",filterGroups:"按会话类型和项目筛选",
   add:"添加对话",syncDetails:"上次同步详情",settings:"数据与设置",migration:"备份与迁移",location:"存储位置",
   sync:"同步本机",autoSyncing:"自动同步中",syncTitle:"上次同步 {date}。点击立即同步",syncNow:"点击立即同步"
  },
  sync:{title:"同步详情",attention:"有 {n} 个文件需要检查",complete:"同步完成",changed:"新增 {added} 条，更新 {updated} 条",
   skipped:"自动跳过了 {internal} 项内部审核、{aborted} 项已中止的空会话和 {empty} 项无问答记录。这些记录不计入失败。",
   failedFiles:"未导入的文件",first25:"（前 25 项）",again:"重新同步"},
  tutorial:{sync:"如何同步？",export:"如何导出？",aria:"{name} {text}"},
  choice:{last:"上次更新 {date}",readLocal:"读取本机的对话记录",gemini:"App 粘贴、JSON 或 ZIP",chatgpt:"支持 ZIP 或 JSON",sync:"一键同步",import:"导入对话",file:"导入文件"},
  guide:{
   title:"使用教程",topics:"选择教程",import:"导入 {name}",docs:"官方说明",download:"下载插件",
   troubleFile:"找不到选项或导入失败？",troubleCodex:"没有找到对话？",troubleExport:"恢复前要注意什么？",
   signInGemini:"登录 Gemini",openChatgpt:"打开 ChatGPT",privacyPortal:"隐私门户",
   noteGemini:"插件只在你点击后读取问答文字，不含图片和附件。下次更新只需重复第 3、4 步。",
   noteFile:"拾页只归档问答文字。图片和附件请保留原包。有新对话时，重新导出并导入即可。",
   chatgptExtra:"单个文件上限 2 GB。压缩包太大时，先解压再选对应的 JSON。",
   extName:"拾页 · Gemini 导出",extStart:"开始读取对话",extDownload:"下载 JSON",
   gemini:{
    title:"用浏览器插件导出 Gemini 对话",
    s1t:"下载并解压插件",s1b:"点击下方「{button}」，把 <code>Shiye-Gemini.zip</code> 解压到固定位置。安装后请保留解压的文件夹。",
    s2t:"在 Chrome 或 Edge 中加载",s2b:"在地址栏输入 <code>chrome://extensions</code> 或 <code>edge://extensions</code>。开启「开发者模式」，点「加载已解压的扩展程序」，选择包含 <code>manifest.json</code> 的文件夹。",
    s3t:"手动读取对话",s3b:"在同一浏览器{link}，确认与 Gemini App 使用同一账号，且网页可看到所需会话。从扩展菜单打开「{ext}」，点「{start}」，保持页面打开。",
    s4t:"下载 JSON，回到拾页",s4b:"核对会话数量后点「{download}」。回到这里点「{import}」，选择 <code>gemini-conversations.json</code>。",
    trouble:"读不到对话时，先检查 Gemini 网页里能否看到历史记录。多个账号请分开使用浏览器配置。若网页接口变化，插件可能无法读取全部对话。导入时请选插件生成的 JSON，不要选插件安装包。"
   },
   chatgpt:{
    title:"从 ChatGPT 导出聊天记录",
    s1t:"进入数据控制",s1b:"{link}，登录后点击头像，进入「设置」→「数据控制」。",
    s2t:"申请导出",s2b:"在「导出数据」旁点「导出」，然后确认。准备文件可能需要几天，最长可达 7 天。",
    s3t:"下载 ZIP 文件",s3b:"收到邮件或短信后，用申请导出的同一账号打开下载链接。从设置申请的下载链接在收到后 <b>24 小时</b>内有效。",
    s4t:"回到拾页导入",s4b:"点下方「{import}」，选择整个 ZIP。也可解压后选择 <code>conversations.json</code>。有多个带编号的对话 JSON 时可以多选。",
    trouble:"请选对话 JSON，HTML 文件只能用来浏览。个人账号也可通过 {link}申请数据。Business、Enterprise 等受管工作区请联系管理员。"
   },
   codex:{
    title:"同步这台电脑上的 Codex",
    s1t:"先在本机使用 Codex",s1b:"确认这台电脑上已保存至少一条 Codex 对话。无需申请导出包。",
    s2t:"点击「{sync}」",s2b:"拾页会读取本机的会话和已归档记录。同步后点左侧的「{plain}」或项目名查看，后台任务另列在「{aux}」。",
    s3t:"按需开启自动同步",s3b:"打开「{settings}」，勾选「{auto}」。拾页运行时每 5 分钟检查一次，退出应用后暂停。",
    trouble:"点击侧栏同步按钮旁的详情图标，查看跳过和失败的原因。没有问答的记录会跳过。另一台电脑里的拾页记录可以通过「{migration}」带过来。"
   },
   zcode:{
    title:"读取这台电脑上的 ZCode 对话",
    s1t:"先在本机使用 ZCode",s1b:"ZCode 会把每个任务的对话保存在这台电脑上，无需申请导出包。",
    s2t:"点击「{sync}」",s2b:"拾页会读取各个项目的任务和分支对话。后台子任务的记录会跳过，工具调用和系统提醒也不收录，只归档你的提问和回复。",
    s3t:"在 ZCode 中继续对话",s3b:"点开对话，点击「{continue}」并选择 ZCode，再选择项目文件夹。拾页会在 ZCode 中新增一个任务，回到 ZCode 打开该项目即可看到。",
    trouble:"点击侧栏同步按钮旁的详情图标，查看跳过和失败的原因。ZCode 更新后请重新同步。另一台电脑里的拾页记录可以通过「{migration}」带过来。"
   },
   antigravity:{
    title:"导入和导出 Antigravity（反重力）会话",
    s1t:"同步本机记录",s1b:"点击「{sync}」，拾页会从 ~/.gemini/antigravity/brain 读取已保存的问答。",
    s2t:"从文件导入",s2b:"在会话目录的 .system_generated/logs 下选择 transcript.jsonl 或 transcript_full.jsonl，也可选包含这些日志的 ZIP。",
    s3t:"在反重力继续",s3b:"点击「{continue}」并选择 Antigravity，将问答粘贴到新对话，或解压后添加 context.md 作为上下文。",
    trouble:"拾页只读取可用的文本日志。如果会话缺失，请在 Antigravity 打开该会话，等回复完成后再同步。"
   },
   workbuddy:{
    title:"读取这台电脑上的 WorkBuddy 对话",
    s1t:"先在本机使用 WorkBuddy",s1b:"WorkBuddy 发出消息后会将会话保存在这台电脑上，无需申请导出包。",
    s2t:"点击「{sync}」",s2b:"拾页会读取各个工作区的会话。定时自动任务、子任务记录、工具调用和思考过程不收录，只归档你的提问和回复。",
    s3t:"在 WorkBuddy 中继续对话",s3b:"点开对话，点击「{continue}」并选择 WorkBuddy，再选择项目文件夹。拾页会在 WorkBuddy 该工作区的会话列表中新增一条对话。",
    trouble:"已删除的对话不会读取。若列表不完整，先打开一次 WorkBuddy 让它完成保存，再重新同步。另一台电脑里的拾页记录可以通过「{migration}」带过来。"
   },
   export:{
    name:"导出与换机",title:"从拾页导出对话或迁移档案",
    s1t:"继续会话",s1b:"选择 Gemini App 可下载兼容 ZIP，或复制问答到新对话。选择 Codex、ZCode、WorkBuddy 或 Claude Code 和项目文件夹。Codex 和 Claude Code 可在 App 或终端打开同一份会话，ZCode 和 WorkBuddy 会在应用中列出这份副本。本机已有的 Codex 原会话也可以直接打开。",
    s2t:"保存一条对话",s2b:"点开对话，点击正文右上角的导出图标，浏览器会下载一份可阅读的 Markdown 文本文件（.md）。",
    s3t:"按平台或项目批量导出",s3b:"先在左侧选来源或项目，也可以搜索关键词。点右上角「{bulk}」，核对数量后下载 ZIP。只会导出当前筛选范围内的对话。",
    s4t:"换电脑时导出完整备份",s4b:"在原电脑点「{migration}」→「{export}」。将 <code>.shiye</code> 文件带到新电脑，打开拾页，点「{restore}」或「{migration}」，选择文件并核对预览。",
    trouble:"换机请使用 .shiye 文件。恢复会替换新电脑上的记录和设置，有原档案时会先保存副本。备份含对话原文，未加密，请妥善保管。"
   }
  },
  reader:{
   back:"返回列表",unfavorite:"取消收藏",favorite:"收藏对话",copyAll:"复制全文",exportOne:"导出本条对话",continue:"继续会话",
   messages:"{n} 条消息",copyMessage:"复制这条消息",prev:"上一处",next:"下一处",matches:"正文匹配 {i} / {n}",pick:"选择一条对话，在这里查看原文",
   favorited:"已添加到我的收藏",unfavorited:"已取消收藏"
  },
  gemini:{
   importTitle:"导入 Gemini App 对话",paste:"从 App 粘贴",
   pasteBody:"从桌面端或手机复制问答，按轮粘贴到拾页。只保存你填写的文字。",pasteButton:"粘贴问答",
   bulkTitle:"从同一 Google 账号批量导入",guideLink:"插件教程",
   bulkBody:"在网页端确认能看到 App 中的会话，按照{guide}导出 JSON，保留多轮问答。",
   bulkTakeout:"也可在 {link} 导出 Gemini 应用活动，选择 JSON 格式。支持 MyActivity.json 和含该文件的 ZIP。每条活动单独归档。",takeout:"Google Takeout",
   choose:"选择 JSON 或 ZIP",pasteTitle:"粘贴 Gemini 问答",
   pasteNote:"按时间顺序填写，可添加多轮。拾页会用第一条提问作标题，记录导入时间。",
   round:"第 {n} 轮",question:"粘贴提问",answer:"粘贴回答",addRound:"添加下一轮",importInto:"导入拾页",both:"请同时填写提问和回答。",
   exportTitle:"导入到 Gemini App",scopeTitle:"当前筛选的 {n} 条对话",
   exportBody:"拾页在本机生成 ChatGPT 格式的兼容 ZIP，包含标题、问答文字和时间。文件未加密，不含附件。拾页不会自动上传。",
   downloadZip:"下载 Gemini 导入包",confirmTitle:"在 Gemini 确认导入",
   confirmBody:"打开{link}，核对个人 Google 账号，在「导入聊天记录」中添加 ZIP，无需解压。完成后在同一账号的 App 中查找对话。",
   importPage:"Gemini 导入页",googleNotes:"Google 说明",
   limits:"账号和地区有限制，兼容包可能无法识别。重复上传可能覆盖已导入的会话。{link}",
   chatDirectly:"也可以直接接着聊",chatDirectlyBody:"复制问答后，在 Gemini 新对话中粘贴，检查内容再发送。",
   copyQA:"复制问答",openApp:"打开 Gemini App",web:"网页版",zipReady:"已生成 ZIP。请在 Gemini 中手动选择下载的文件。",building:"正在生成导入包…",qaCopied:"已复制问答",
   clipboard:"以下是历史对话，仅供参考。请等待我的新问题。\n\n",incomplete:"对话内容不完整，无法生成 Gemini 导入包。"
  },
  session:{
   title:"继续会话",openOriginal:"在 Codex App 打开原会话",copyTitle:"创建会话副本",targets:"目标工具",
   body:"将问答文字保存为新的本机会话，保留原对话。工具调用、附件和项目文件不会迁移。请只在可信项目中继续。",
   chooseFolder:"选择项目文件夹",projectFolder:"项目文件夹",create:"创建会话",rechoose:"重新选择",picking:"请在系统窗口中选择项目…",creating:"正在创建会话…",created:"{name} 会话已创建",
   codexSame:"桌面端和终端可以打开同一份本机会话。",claudeOpen:"在 Claude Code 中打开这个项目，或在项目终端运行下面的命令。",
   zcodeOpen:"拾页已在 ZCode 中新增一个任务。回到 ZCode 打开这个项目文件夹即可找到；若未显示，请重启 ZCode。",
   workbuddyOpen:"拾页已在 WorkBuddy 中为这个工作区新增一条对话。重新打开 WorkBuddy 即可找到；若未显示，请重启 WorkBuddy。",
   openCodex:"在 Codex App 中打开",terminalCommand:"终端命令",showFile:"查看会话文件位置",copyCommand:"复制命令",continueTerminal:"在终端继续",
   commandCopied:"已复制继续会话的命令。",openingTerminal:"正在打开终端…",terminalOpened:"已请求打开终端。若提示找不到命令，请先安装 {name} 命令行工具。",
   openingCodex:"正在打开 Codex App…",codexOriginal:"已请求 Codex App 打开原会话。",
   codexNew:"已请求 Codex App 打开新会话。若未显示，可点击「{terminal}」。",
   changed:"项目位置已更改。",projectInvalid:"项目文件夹不可用，请重新选择。",chooseTarget:"请选择目标工具。",
   projectChanged:"项目位置已更改，请重新选择。",noUserMessage:"这条对话缺少有效的用户消息，无法创建会话。",
   toolMissing:"{name} 还没有在这台电脑上保存过对话。请先在 {name} 完成一次对话，再重新选择文件夹。",
   projectFailed:"未能登记桌面项目，请在 Codex 中添加所选文件夹。",
   indexFailed:"无法写入 Codex 会话索引，请检查本地数据库后重试。",noIndex:"Codex 尚未建立本地索引，请使用下方命令打开会话文件。",
   saveFailed:"无法保存会话，请检查目标工具的会话目录权限和磁盘空间。"
  },
  migration:{
   title:"备份与迁移",exportTitle:"导出完整备份",
   exportBody:"包含全部 {stored} 条记录、{stars} 条收藏、{projects} 个项目及同步设置。备份包含对话原文，未加密，请妥善保管。",
   export:"导出备份",restoreTitle:"在这台电脑上恢复",
   restoreBody:"选择从拾页导出的 .shiye 文件。先预览再确认，恢复后仍使用本机的存储位置。",
   chooseBackup:"选择备份文件",packing:"正在打包并校验全部记录…",backupReady:"备份已生成，请在浏览器下载列表中确认保存。",checking:"正在检查备份文件…",
   confirmTitle:"确认恢复备份",backupTime:"备份时间 {date}",conversations:"对话",aux:"辅助记录",favorites:"收藏",projects:"项目",autoSync:"自动同步",on:"开启",off:"关闭",
   replaceBody:"恢复将替换本机现有的 {n} 条记录和设置。拾页会先在当前档案目录保存一份恢复前的备份。",
   freshBody:"恢复会将备份中的所有记录和设置写入本机。",autoNote:"恢复后会自动读取本机的 Codex、ZCode、WorkBuddy 和 Antigravity 记录。",
   replace:"替换并恢复",confirm:"确认恢复",restoring:"正在恢复，请保持拾页运行…",doneTitle:"恢复完成",
   doneBody:"已恢复 {stored} 条记录、{stars} 条收藏和 {projects} 个项目。",previous:"恢复前的备份",view:"查看对话",preRestoreFile:"拾页-恢复前-"
  },
  backup:{tooLarge:"档案超出当前备份容量，请联系维护人员。",version:"当前版本无法读取这份备份，请使用新版拾页。",
   invalid:"备份不完整或格式错误。请使用拾页导出的 .shiye 文件。",writeFailed:"无法写入，请检查磁盘空间和权限。",
   changed:"文件已变化，请重新选择并确认备份。",preFailed:"无法保存恢复前的备份，已取消恢复。请检查档案目录和可用空间。"},
  unit:{records:"{n} 条",projects:"{n} 个"},
  settings:{
   title:"数据与设置",location:"存储位置",openFolder:"打开文件夹",reveal:"在访达中显示",change:"更改位置…",reconnect:"重新连接",
   auto:"自动同步本机对话",autoHint:"拾页运行时，每 5 分钟检查本机新对话。",
   existing:"从已有 hstry 资料库导入",existingHint:"复制对话到拾页，保留原资料库。",import:"导入",
   unavailable:"档案暂时无法打开。请检查存储设备和文件权限，恢复连接后重试。",
   info:"{n} 条记录 · 收藏和同步设置也保存在此文件中。导出文件由浏览器另存。",pickFolder:"请在系统窗口中选择文件夹。",
   autoOn:"已开启每 5 分钟同步",autoOff:"已暂停自动同步",changeTitle:"更改存储位置",current:"当前位置",new:"新位置",
   moveBody:"拾页会复制现有对话、收藏和设置，校验成功后只更新新位置。原文件会保留，作为切换时的副本。",
   moveHint:"建议选择本机私人文件夹。请勿让多台设备同时写入同一个档案。",
   confirmChange:"确认更改",moving:"正在复制并校验，请保持拾页运行…",moved:"已更改位置，校验通过，共 {n} 条对话。原文件已保留。",back:"返回设置"
  },
  process:{
   syncing:"正在同步本机 Codex、ZCode、WorkBuddy 和 Antigravity 对话…",importing:"正在导入 {name} · {i} / {n}",importingLibrary:"正在导入已有档案…",
   syncDone:"同步完成，新增 {added} 条，更新 {updated} 条",syncLatest:"本机对话已是最新",importPartial:"新增 {added} 条，更新 {updated} 条，另有 {failed} 项未导入。",
   latest:"已是最新记录",failedSuffix:"，有 {n} 项未能导入，请检查文件。",opening:"档案正在打开，请稍候。",viewGuide:"查看教程"
  },
  welcome:{title:"把 AI 对话收在一起",body:"Gemini 可粘贴或导入文件，ChatGPT 可导入导出包，Codex、ZCode、WorkBuddy 和 Antigravity 可直接同步。",guide:"导入与导出教程",restore:"从备份恢复"},
  add:{title:"添加对话",hint:"第一次导入？点击平台旁的教程，按步骤获取文件。"},
  empty:{
   noMatch:"没有找到相关对话",noFavorites:"暂时没有收藏",noBucket:"暂无{label}",noSource:"还没有 {name} 对话",shorter:"换个短一些的关键词试试。",
   syncHint:"可以点击同步，检查是否有新对话。",starHint:"点击对话右上角的星标即可收藏。",codexHint:"点击下方按钮读取本机记录。",
   geminiHint:"使用拾页浏览器插件导出对话，再选择插件生成的 JSON 文件。",exportHint:"先从 {name} 导出聊天记录，再导入 ZIP 或 JSON 文件。",
   clear:"清空搜索",browseAll:"浏览全部对话"
  },
  batch:{projects:"每个目标文件夹对应一个 Codex 项目。要分开保留多个项目，请分别选择文件夹。为避免运行中的 Codex 覆盖项目列表，建议先退出 Codex，导入后再打开。",title:"批量导入到其他工具",scope:"可勾选整个项目或单条对话。当前筛选范围已排除目标工具自身的对话。",all:"全选当前范围",next:"下一步",empty:"当前范围没有可导入的对话",plain:"未归类到项目",count:"已选 {n} / {total} 条",skip:"已批量导入到同一工具、同一目录且内容未变的对话会跳过。",folder:"选择默认文件夹",back:"上一步",start:"导入 {n} 条",progress:"已处理 {n} / {total} 条",result:"已创建 {n} 条 · 跳过 {skipped} 条 · 失败 {failed} 条"},
  bulk:{title:"导出 {n} 条对话",body:"将当前范围的对话分别保存为 Markdown 文件，打包下载为 ZIP。如需换机并保留收藏和设置，请使用「{migration}」。",guide:"查看导出与换机教程",toGemini:"导入到 Gemini App",download:"下载 ZIP"},
  download:{preparing:"正在整理文件…",ready:"已生成文件，请查看浏览器下载列表"},
  copy:{pathCopied:"已复制路径"},
  file:{backup:"拾页备份-",conversations:"拾页对话档案.zip",geminiZip:"Gemini-聊天记录-",markdown:"对话.md",exportDir:"拾页导出-"},
  panels:{nav:"侧栏",list:"对话列表",reader:"阅读区",collapse:"收起{label}",expand:"展开{label}",pixels:"{n} 像素",unsaved:"未能保存布局，本次调整仍然有效。"},
  header:{menu:"打开侧栏",panes:"显示或收起分栏",guide:"使用教程",bulk:"批量导入 / 导出"},
  search:{placeholder:"搜索标题或对话内容"},
  divider:{nav:"调整侧栏宽度",navTitle:"左右拖动调整侧栏宽度，双击恢复默认宽度",list:"调整对话列表宽度",listTitle:"左右拖动调整对话列表宽度，双击恢复默认宽度"},
  list:{sortNewest:"最新优先",sortOldest:"最早优先",more:"加载更多对话"},
  favorites:{title:"我的收藏"},
  preview:{copyPath:"点击复制路径",table:"表格",task:"任务状态"},
  server:{
   pickBusy:"请先完成已打开的文件夹选择。",pickFailed:"未能打开文件夹选择窗口，请重试。",
   engineFailed:"处理未完成，请检查磁盘空间，或分批导入文件。",engineUnreadable:"读取失败，请重新打开拾页。",
   auth:"请双击拾页，重新打开本机档案。",busy:"正在更新对话，请稍候再试。",backupInvalid:"请选择有效的拾页备份文件。",
   sourceFirst:"请先选择平台。",tooLarge:"请先解压，再选择不超过 2 GB 的对话文件。",inputTooLong:"输入过长",
   sessionExpired:"会话选择已失效，请使用下方命令在终端继续。",rechooseProject:"请重新选择项目文件夹。",
   runCommand:"请在项目目录中运行下方命令。",terminalFailed:"未能打开终端，请复制命令，在项目目录中运行。",
   codexUnavailable:"无法打开 Codex App。请确认桌面端已安装，并允许打开 codex:// 链接。",
   revealFailed:"无法打开文件夹，请检查磁盘连接。",choiceExpired:"选择已失效，请重新选择文件夹。",
   nothingToExport:"没有可导出的对话。",zipFailed:"未能生成压缩包。",generic:"处理失败，请检查文件并重试。",requestFailed:"请求失败，请重新打开拾页。",
   consoleStarted:"拾页已启动，关闭此窗口即可退出。",consoleOpen:"请在浏览器中打开"
  },
  storage:{
   missing:"无法打开档案。请接回存储设备，检查文件位置和读写权限后重试。",
   configUnreadable:"存储设置无法读取，请检查 ShiyeDesk 中的 storage.json。",chooseFolder:"请选择文件夹。",
   exists:"这里已有同名档案。为避免覆盖，请新建一个文件夹。",sameFolder:"已经在使用这个文件夹。",
   notWritable:"无法写入所选文件夹，请检查权限或选择其他位置。",moved:"原存储位置已变更或不可用，请重新选择。",
   folderChanged:"文件夹已更改，请重新选择。",verifyFailed:"新档案校验失败，仍使用原位置。",
   moveFailed:"未能切换位置，请检查文件夹权限和剩余空间。原档案已保留。"
  },
  codex:{indexWarning:"暂时无法读取完整的 Codex 项目列表，请稍后再同步。",originalMissing:"本机未找到可打开的原会话。请选择项目文件夹，创建新的会话副本。",invalidId:"Codex 会话编号无效。"},
  zcode:{indexWarning:"暂时无法读取 ZCode 的会话库。请更新拾页或 ZCode 后重新同步。"},
  win:{pickProject:"选择要继续工作的项目文件夹",pickStorage:"选择拾页的存储位置"}
 }
}
const tables=Object.fromEntries(Object.entries(messages).map(([lang,table])=>[lang,flat(table)]))
let lang=normalize(globalThis.process?.env?.SHIYE_LANG)

export const has=key=>key in tables[lang]||key in tables.en
export function getLanguage(){return lang}
export function setLanguage(value){lang=normalize(value)}
export function htmlLanguage(){return lang==='zh'?'zh-CN':'en'}

export function t(key,params){
 const text=tables[lang][key]??tables.en[key]??key
 return params?text.replace(/\{(\w+)\}/g,(m,k)=>params[k]??m):text
}

// Errors meant for the user; anything else is reported generically.
export class Notice extends Error{
 constructor(message,key){super(message);this.key=key}
}
export const notice=(key,params)=>new Notice(t(key,params),key)

export function formatDate(n,full=false){
 if(!n)return t('time.unknown')
 const options={...dateFormats[lang][full?'full':'short'],hour12:false}
 if(!full&&new Date(n).getFullYear()!==new Date().getFullYear())options.year='numeric'
 return new Date(n).toLocaleString(locales[lang],options)
}

// Labels the Codex index stores as stable identifiers in the archive.
const storedLabels={'普通会话':'category.plain','内部审核':'aux.review','自动任务':'aux.automation','AI 创建的会话':'aux.agent','子任务':'aux.subtask','未命名项目':'category.untitled'}
export const categoryLabel=text=>storedLabels[text]?t(storedLabels[text]):text
// "[图片]" is the archived marker for an image that was not kept.
export const imageText=text=>text.replaceAll('[图片]',t('image'))
