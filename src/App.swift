import Cocoa

// Menu text follows the language chosen in the app; the Node side keeps it next to the layout.
let language:String={
    let env=ProcessInfo.processInfo.environment
    let home=env["SHIYE_LIBRARY"] ?? NSHomeDirectory()+"/Library/Application Support/ShiyeDesk"
    if let data=FileManager.default.contents(atPath:home+"/language.json"),
       let json=try? JSONSerialization.jsonObject(with:data) as? [String:String],json["lang"]=="en"{return "en"}
    return "zh"
}()
func L(_ en:String,_ zh:String)->String{language == "zh" ? zh : en}

final class Launcher:NSObject,NSApplicationDelegate {
    let server=Process()
    let output=Pipe()
    var item:NSStatusItem!
    var address:URL?
    var closing=false
    func applicationDidFinishLaunching(_ note:Notification){
        item=NSStatusBar.system.statusItem(withLength:NSStatusItem.squareLength)
        item.button?.image=NSImage(systemSymbolName:"books.vertical.fill",accessibilityDescription:L("Shiye","拾页"))
        item.button?.toolTip=L("Shiye · AI chat archive","拾页 · AI 对话档案")
        let menu=NSMenu()
        menu.addItem(withTitle:L("Open Shiye","打开拾页"),action:#selector(visit),keyEquivalent:"o").target=self
        menu.addItem(.separator())
        menu.addItem(withTitle:L("Quit Shiye and stop the service","退出拾页并停止服务"),action:#selector(stop),keyEquivalent:"q").target=self
        item.menu=menu
        let base=Bundle.main.resourceURL!
        server.executableURL=base.appendingPathComponent("node")
        server.arguments=["--no-warnings",base.appendingPathComponent("server.mjs").path,"--launcher"]
        server.standardOutput=output
        server.standardError=FileHandle.nullDevice
        var environment=["HOME":NSHomeDirectory(),"PATH":"/usr/bin:/bin","LANG":"en_US.UTF-8","TMPDIR":NSTemporaryDirectory()]
        for name in ["CODEX_HOME","CLAUDE_CONFIG_DIR"] {
            if let path=ProcessInfo.processInfo.environment[name], path.hasPrefix("/") { environment[name]=path }
        }
        if let library=ProcessInfo.processInfo.environment["SHIYE_LIBRARY"] { environment["SHIYE_LIBRARY"]=library }
        server.environment=environment
        output.fileHandleForReading.readabilityHandler={handle in
            let bytes=handle.availableData
            if bytes.isEmpty {handle.readabilityHandler=nil;return}
            guard let s=String(data:bytes,encoding:.utf8)?.trimmingCharacters(in:.whitespacesAndNewlines),let url=URL(string:s),url.host=="127.0.0.1" else{return}
            DispatchQueue.main.async { self.address=url;self.visit() }
        }
        server.terminationHandler={_ in DispatchQueue.main.async {if !self.closing {self.failed()} } }
        do{ try server.run() }catch{ failed() }
    }
    func failed(){
        let alert=NSAlert()
        alert.messageText=L("Shiye could not start","拾页未能启动")
        alert.informativeText=L("Move the complete Shiye app into the Applications folder, make sure there is enough disk space, then open it again.","请把完整的拾页应用移到应用程序文件夹，确认磁盘空间充足后重新打开。")
        alert.runModal()
        NSApp.terminate(nil)
    }
    func applicationShouldHandleReopen(_ sender:NSApplication,hasVisibleWindows flag:Bool)->Bool{visit();return true}
    @objc func visit(){if let url=address {NSWorkspace.shared.open(url)}}
    @objc func stop(){closing=true;NSApp.terminate(nil)}
    func applicationWillTerminate(_ note:Notification){closing=true;if server.isRunning {server.terminate()}}
}
let app=NSApplication.shared
let project=CommandLine.arguments.contains("--choose-project")
if project || CommandLine.arguments.contains("--choose-folder") {
    app.setActivationPolicy(.accessory)
    let panel=NSOpenPanel()
    panel.title=project ? L("Shiye · Choose the target project","拾页 · 选择目标项目") : L("Shiye · Change storage location","拾页 · 更改存储位置")
    panel.message=project ? L("Choose the project folder you want to keep working in. The session is saved in the target tool's local directory.","请选择你要继续工作的项目文件夹。会话保存在目标工具的本机目录中。") : L("Choose or create a private folder for the conversation archive.","请选择或新建一个私人文件夹，用于存放对话档案。")
    panel.canChooseDirectories=true
    panel.canChooseFiles=false
    panel.canCreateDirectories=true
    panel.allowsMultipleSelection=false
    panel.prompt=L("Choose folder","选择文件夹")
    app.activate(ignoringOtherApps:true)
    if panel.runModal() == .OK, let url=panel.url {
        FileHandle.standardOutput.write(Data(url.path.utf8))
    }
    exit(0)
}
let launcher=Launcher()
app.delegate=launcher
app.run()
