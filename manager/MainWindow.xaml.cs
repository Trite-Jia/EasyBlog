using System.Windows.Media.Animation;
using System.Diagnostics;
using System.IO;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Input;
using System.Windows.Media;
using Microsoft.Win32;
using Microsoft.VisualBasic;

namespace Manager;

public record Item(string key, string name, string type = "", string status = "", string file = "", bool folder = false, bool custom = false, string size = "", string published = "", string modified = "", int words = 0, string id = "", bool duplicate = false, int count = 0, string detail = "", long length = 0)
{
    public string Parent => key.Contains('/') ? key[..key.LastIndexOf('/')] : "";
    public string Label => (folder ? "▸  " : "") + name;
    public string Kind => type + (custom ? " *" : "");
    public string Mark => status + (duplicate ? " · 重复" : "");
}
public record Git(string head, string info, Dictionary<string, string> flags, bool commit, bool publish, int ahead);
public record UndoState(int count, string label, string id);
public record Snapshot(Git state, UndoState undo, Item[] items, Item[] assets, int words, string total);
public partial class MainWindow : Window
{
    static readonly string Root = FindRoot();
    static string FindRoot()
    {
        for (DirectoryInfo? d = new(AppContext.BaseDirectory); d != null; d = d.Parent)
            if (File.Exists(Path.Combine(d.FullName, "manager", "engine.mjs"))) return d.FullName;
        return Environment.CurrentDirectory;
    }
    [STAThread]
    public static void Main(string[] args)
    {
        var app = new Application();
        var w = new MainWindow();
        if (args.Contains("--test")) w.treeFile = Path.Combine(Root, "manager", "obj", "tree-" + Guid.NewGuid() + ".json");
        w.LoadTreeState();
        if (args.Contains("--test"))
        {
            w.Loaded += async (_, _) =>
            {
                try
                {
                    if (w.Splash.Visibility != Visibility.Visible || !w.Loading.IsIndeterminate) throw new Exception("启动页未启用");
                    await w.Do(() => w.Refresh(false));
                    bool visible = false;
                    await w.Do(async () =>
                    {
                        visible = w.Tree.IsEnabled && w.Working.IsVisible && w.Splash.Visibility == Visibility.Collapsed;
                        await Task.Delay(80);
                    });
                    if (!visible || w.Working.IsVisible) throw new Exception("操作动画状态错误");
                    w.ShowStats(); w.ShowAssets(""); w.Browse("");
                    await w.Dispatcher.InvokeAsync(() => w.UpdateLayout(), System.Windows.Threading.DispatcherPriority.ApplicationIdle);
                    w.CheckDragGestures();
                    var dialog = new CommitDialog(w, w.data.state, 0);
                    if (!dialog.Submit.IsEnabled || !dialog.Message.Text.Contains("更新笔记")) throw new Exception("缺少默认提交说明");
                    dialog.Message.Text = "  \r\n";
                    if (dialog.Submit.IsEnabled) throw new Exception("不应允许空白提交说明");
                    dialog.Message.Text = "新增笔记\r\n\r\n补充示例";
                    if (!dialog.Submit.IsEnabled) throw new Exception("无法编辑提交说明");
                    dialog.Close();
                    await w.CheckTreeState();
                    await w.CheckHoverExpansion();
                    var root = w.Tree.Items.Cast<TreeViewItem>().Single();
                    if (root.Header.ToString() != "posts" || !root.IsExpanded ||
                       !root.Items.Cast<TreeViewItem>().Select(t => (Item)t.Tag).SequenceEqual(w.data.items.Where(n => n.folder && n.Parent == "")))
                        throw new Exception("根目录树不正确");
                    if (root.Items.Count > 0) w.Browse(((Item)((TreeViewItem)root.Items[0]).Tag).key);
                    root.IsSelected = true; w.UpdateLayout();
                    if (!w.Table.Items.Cast<Item>().SequenceEqual(w.data.items.Where(n => n.Parent == "")))
                        throw new Exception("根目录表格缺少笔记");
                    if (w.Table.Columns[1] is not DataGridTemplateColumn) throw new Exception("类型列缺少选择器");
                    var image = new System.Windows.Media.Imaging.RenderTargetBitmap((int)w.ActualWidth, (int)w.ActualHeight, 96, 96, PixelFormats.Pbgra32);
                    image.Render((Visual)w.Content);
                    var png = new System.Windows.Media.Imaging.PngBitmapEncoder(); png.Frames.Add(System.Windows.Media.Imaging.BitmapFrame.Create(image));
                    using (var output = File.Create(Path.Combine(Root, "manager", "obj", "smoke.png"))) png.Save(output);
                    File.WriteAllText(Path.Combine(Root, "manager", "obj", "smoke.txt"), $"{w.data.items.Length} nodes {w.data.assets.Length} resources {w.Table.Items.Count} roots");
                    app.Shutdown(0);
                }
                catch (Exception e) { File.WriteAllText(Path.Combine(Root, "manager", "obj", "smoke.txt"), e.ToString()); app.Shutdown(1); }
            };
            w.ShowInTaskbar = false; w.Opacity = 0;
        }
        else w.Loaded += async (_, _) =>
        {
            await w.Do(() => w.Refresh(false));
            if (w.data != null) await w.CheckRemote();
        };
        app.Run(w);
    }
    Snapshot data = null!;
    string current = "", mode = "notes", filter = "", url = "";
    bool busy, building, publishing, filtered;
    readonly Dictionary<string, TreeViewItem> folders = new();
    string treeFile = Path.Combine(Root, ".easyblog", "tree.json");
    HashSet<string> expanded = new() { "" };
    void LoadTreeState()
    {
        try
        {
            if (File.Exists(treeFile)) expanded = JsonSerializer.Deserialize<HashSet<string>>(File.ReadAllText(treeFile)) ?? new() { "" };
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or JsonException)
        {
            Status.Text = "无法读取目录状态，已使用默认设置";
        }
    }
    void SaveTreeState()
    {
        try
        {
            Directory.CreateDirectory(Path.GetDirectoryName(treeFile)!);
            var tmp = treeFile + ".tmp";
            File.WriteAllText(tmp, JsonSerializer.Serialize(expanded));
            File.Move(tmp, treeFile, true);
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            Status.Text = "无法保存目录状态，本次打开期间仍会保留";
        }
    }
    void ExpansionChanged(object sender, RoutedEventArgs e)
    {
        if (building || previewing || e.OriginalSource is not TreeViewItem { Tag: Item n } item) return;
        // A hidden descendant keeps its own expansion preference.
        if (item.IsExpanded ? expanded.Add(n.key) : expanded.Remove(n.key)) SaveTreeState();
    }
    void MoveTreeState(string from, string to)
    {
        string Map(string key) => key == from || key.StartsWith(from + "/", StringComparison.Ordinal) ? to + key[from.Length..] : key;
        expanded = expanded.Select(Map).ToHashSet();
        current = Map(current);
        SaveTreeState();
    }
    Item? Selected => Table.SelectedItem as Item;
    static Brush ColorOf(string c) => (Brush)new BrushConverter().ConvertFromString(c)!;
    static string FileAt(string k) => Path.Combine(Root, "posts", k.Replace('/', '\\'));
    static string Join(string k, string name) => k == "" ? name : k + "/" + name;
    static void Open(string file, string arg = "")
    {
        var p = new ProcessStartInfo(file) { UseShellExecute = true };
        if (arg != "") p.ArgumentList.Add(arg);
        Process.Start(p);
    }
    public MainWindow()
    {
        InitializeComponent();
        hoverTimer.Tick += ExpandHovered;
        Closed += (_, _) => StopHover();
        Tree.AddHandler(TreeViewItem.ExpandedEvent, new RoutedEventHandler(ExpansionChanged));
        Tree.AddHandler(TreeViewItem.CollapsedEvent, new RoutedEventHandler(ExpansionChanged));
        PreviewKeyDown += (_, e) =>
        {
            if (busy && e.Key != Key.System) { e.Handled = true; return; }
            if (e.Key == Key.Z && Keyboard.Modifiers == ModifierKeys.Control && !Query.IsKeyboardFocusWithin && Undo.IsEnabled && activeDrag == null)
            {
                e.Handled = true;
                UndoClick(this, e);
            }
        };
        // A popup may consume the click that dismisses it. Never reuse an earlier press.
        AddHandler(Mouse.PreviewMouseDownEvent, new MouseButtonEventHandler(StartDrag), true);
        AddHandler(Mouse.PreviewMouseUpEvent, new MouseButtonEventHandler((_, _) => CancelPress()), true);
        AddHandler(Mouse.LostMouseCaptureEvent, new MouseEventHandler((_, _) => CancelPress()), true);
        Deactivated += (_, _) => CancelPress();
        PreviewKeyDown += (_, e) => { if (e.Key == Key.Escape) CancelPress(); };
        // Keep an external file drag alive across the gap between the table and toolbar.
        bool insideWorkspace = false;
        NotePane.PreviewDragEnter += (_, _) => insideWorkspace = true;
        NotePane.PreviewDragLeave += (_, _) =>
        {
            insideWorkspace = false;
            if (activeDrag == null) Dispatcher.BeginInvoke(System.Windows.Threading.DispatcherPriority.Background,
                new Action(() => { if (!insideWorkspace && highlighted == null) RestoreTree(); }));
        };
        NotePane.DragEnter += RejectDrop;
        NotePane.DragOver += RejectDrop;
        NotePane.Drop += (_, e) => { RejectDrop(NotePane, e); ClearDrag(); RestoreTree(); };
        foreach (var el in new Control[] { Tree, Table })
        {
            el.PreviewDragEnter += Over; el.PreviewDragOver += Over; el.PreviewDrop += DropIt;
            el.PreviewDragLeave += (_, _) =>
            {
                ClearDrag();
                // WPF also raises DragLeave between child visuals inside the tree.
                if (el == Tree && activeDrag == null) Dispatcher.BeginInvoke(System.Windows.Threading.DispatcherPriority.Background,
                    new Action(() => { if (highlighted == null && !Table.IsMouseOver) RestoreTree(); }));
            };
            el.PreviewMouseMove += Drag;
        }
        Tree.PreviewMouseLeftButtonUp += (_, e) =>
        {
            if (!busy && Ancestor<ToggleButton>(e.OriginalSource) == null &&
                Ancestor<TreeViewItem>(e.OriginalSource)?.Tag is Item n &&
                (mode != "notes" || current != n.key || filtered)) Browse(n.key);
        };
        var previousBranch = "";
        var timer = new System.Windows.Threading.DispatcherTimer { Interval = TimeSpan.FromSeconds(2) };
        string Head()
        {
            try { return File.ReadAllText(Path.Combine(Root, ".git", "HEAD")) + File.GetLastWriteTimeUtc(Path.Combine(Root, ".git", "refs", "heads", "main")).Ticks; } catch { return ""; }
        }
        previousBranch = Head();
        timer.Tick += async (_, _) =>
        {
            if (busy || data == null || activeDrag != null || previewFolder != null) return;
            var h = Head(); if (h != previousBranch) { previousBranch = h; await Do(() => Refresh(false)); }
        };
        timer.Start();
        Table.PreviewMouseRightButtonDown += (_, e) => { if (Ancestor<DataGridRow>(e.OriginalSource)?.Item is Item n) Table.SelectedItem = n; };

    }
    async Task<JsonObject> Call(object payload)
    {
        var p = new ProcessStartInfo("node", "manager/engine.mjs") { WorkingDirectory = Root, UseShellExecute = false, CreateNoWindow = true, RedirectStandardInput = true, RedirectStandardOutput = true, RedirectStandardError = true, StandardInputEncoding = new UTF8Encoding(false), StandardOutputEncoding = Encoding.UTF8, StandardErrorEncoding = Encoding.UTF8 };
        using var job = Process.Start(p)!;
        var output = job.StandardOutput.ReadToEndAsync(); var errors = job.StandardError.ReadToEndAsync();
        await job.StandardInput.WriteAsync(JsonSerializer.Serialize(payload)); job.StandardInput.Close();
        await job.WaitForExitAsync();
        var value = await output;
        if (value == "") throw new Exception(await errors);
        var r = JsonNode.Parse(value)!.AsObject();
        if (r["error"] != null) throw new Exception(r["error"]!.ToString());
        return r;
    }
    async Task CheckRemote()
    {
        var local = data;
        GitInfo.Text += "  ·  核对远程中…";
        try
        {
            var state = (await Call(new { op = "remote" })).Deserialize<Git>()!;
            if (busy || data != local) return;
            data = local with { state = state };
            GitInfo.Text = state.info; GitInfo.ToolTip = state.info;
            Commit.IsEnabled = state.commit; Publish.IsEnabled = state.publish && !publishing;
        }
        catch { if (!busy && data == local) GitInfo.Text = local.state.info + "  ·  请刷新远程状态"; }
    }
    async Task Do(Func<Task> fn)
    {
        if (busy) return;
        CancelPress();
        busy = true; Undo.IsEnabled = false; Commit.IsEnabled = Publish.IsEnabled = false;
        Workspace.IsHitTestVisible = false;
        if (data != null)
        {
            ActionText.Text = "正在更新笔记…";
            Working.Visibility = Visibility.Visible;
            Spinner.RenderTransform.BeginAnimation(RotateTransform.AngleProperty, new DoubleAnimation(0, 360, TimeSpan.FromMilliseconds(850)) { RepeatBehavior = RepeatBehavior.Forever });
        }
        try { await fn(); }
        catch (Exception e)
        {
            Status.Text = "操作未完成，请刷新"; MessageBox.Show(this, e.Message, "EasyBlog", MessageBoxButton.OK, MessageBoxImage.Warning);
            try { await Refresh(false); } catch { data = null!; }
        }
        finally
        {
            busy = false; Workspace.IsHitTestVisible = true;
            Loading.IsIndeterminate = false;
            Splash.Visibility = Working.Visibility = Visibility.Collapsed;
            Spinner.RenderTransform.BeginAnimation(RotateTransform.AngleProperty, null);
            Undo.IsEnabled = data?.undo.count > 0;
            Commit.IsEnabled = data?.state.commit == true; Publish.IsEnabled = data?.state.publish == true && !publishing;
        }
    }
    async Task Refresh(bool remote)
    {
        if (remote) ActionText.Text = "正在刷新笔记和远程状态…";
        var d = await Call(new { op = remote ? "refresh" : "scan" });
        data = d.Deserialize<Snapshot>()!;
        GitInfo.Text = data.state.info; GitInfo.ToolTip = GitInfo.Text;
        Changes.Text = $"修改 {data.undo.count} 步";
        Undo.ToolTip = data.undo.count > 0 ? "Ctrl+Z  ·  撤销" + data.undo.label : "没有可撤销的管理器操作";
        Status.Text = $"共 {data.items.Count(x => x.file != "")} 篇   ·   Git 变动 {data.state.flags.Count} 个文件";
        building = true; Tree.Items.Clear(); folders.Clear();
        void Fill(ItemCollection list, string parent)
        {
            foreach (var x in data.items.Where(x => x.Parent == parent && x.folder))
            {
                var t = new TreeViewItem { Header = x.name, Tag = x, ToolTip = x.key + "  ·  " + x.Kind, IsExpanded = expanded.Contains(x.key) };
                folders.Add(x.key, t); list.Add(t); Fill(t.Items, x.key);
            }
        }
        var root = new TreeViewItem { Header = "posts", Tag = new Item("", "posts", folder: true), IsExpanded = expanded.Contains(""), ToolTip = "根目录 · 管理顶层笔记和文件夹" };
        Tree.Items.Add(root); folders.Add("", root);
        Fill(root.Items, ""); building = false;
        if (expanded.RemoveWhere(key => !folders.ContainsKey(key)) > 0) SaveTreeState();
        if (!data.items.Any(x => x.key == current && x.folder)) current = "";
        if (mode == "stats") ShowStats(); else if (mode == "assets") ShowAssets(filter); else Browse(current);
    }
    bool Confirm(string message) => MessageBox.Show(this, message, "EasyBlog Manager", MessageBoxButton.OKCancel, MessageBoxImage.Question, MessageBoxResult.Cancel) == MessageBoxResult.OK;
    async Task Change(object args)
    {
        await Do(async () =>
        {
            ActionText.Text = Status.Text = JsonSerializer.SerializeToNode(args)!["op"]!.ToString() switch
            {
                "commit" => "正在检查、提交并推送…",
                "undo" => "正在撤销上一步…",
                "type" => "正在更新类型…",
                "sort" => "正在保存阅读顺序…",
                "move" => "正在移动或重命名笔记…",
                "import" => "正在导入笔记与资源…",
                "delete" => "正在移到系统回收站…",
                _ => "正在处理…"
            };
            var r = await Call(args);
            if (r["confirm"] != null)
            {
                if (!Confirm(r["confirm"]!.ToString())) { Status.Text = "已取消"; return; }
                var q = JsonSerializer.SerializeToNode(args)!.AsObject(); q["token"] = r["token"]!.ToString();
                r = await Call(q);
                if (r["confirm"] != null) throw new Exception("文件已变化，请重新导入");
            }
            if (r["movedTo"] is JsonNode to)
                MoveTreeState(r["movedFrom"]?.ToString() ?? JsonSerializer.SerializeToNode(args)!["key"]!.ToString(), to.ToString());
            await Refresh(false); Status.Text = r["message"] + "   ·   " + Status.Text;
        });
    }
    void UndoClick(object sender, RoutedEventArgs e)
    {
        if (!busy && data?.undo.count > 0) _ = Change(new { op = "undo", id = data.undo.id });
    }
    void RefreshClick(object s, RoutedEventArgs e) => _ = Do(() => Refresh(true));
    void TreeChange(object s, RoutedPropertyChangedEventArgs<object> e) { if (!building && Tree.SelectedItem is TreeViewItem { Tag: Item n }) Browse(n.key); }
    void AssetsClick(object s, RoutedEventArgs e) { if (!busy && data != null) ShowAssets(""); }
    void StatsClick(object s, RoutedEventArgs e) { if (!busy && data != null) ShowStats(); }
    void Page(string view, string title)
    {
        mode = view; TitleText.Text = title; TitleText.ToolTip = title;
        Table.ItemsSource = null; Table.Columns.Clear(); Table.ContextMenu = null;
        Tools.Children.Clear(); Details.Text = Hint.Text = "";
        Table.Visibility = view == "stats" ? Visibility.Collapsed : Visibility.Visible;
        Stats.Visibility = view == "stats" ? Visibility.Visible : Visibility.Collapsed;
    }
    static void RejectDrop(object sender, DragEventArgs e)
    {
        e.Effects = DragDropEffects.None;
        e.Handled = true;
    }
    Button Tool(string label, Action action)
    {
        var b = new Button { Content = label, Margin = new Thickness(0, 0, 6, 5) };
        b.Click += (_, _) => action(); Tools.Children.Add(b);
        return b;
    }
    void PickType(object sender, RoutedEventArgs e)
    {
        e.Handled = true;
        if (sender is Button { DataContext: Item n } b) TypeMenu(n, b);
    }
    void TypeMenu(Item n, FrameworkElement button)
    {
        if (busy) return;
        Table.SelectedItem = n;
        var menu = new ContextMenu { PlacementTarget = button, Placement = PlacementMode.Bottom, Background = ColorOf("#202B40"), Foreground = Brushes.White, BorderBrush = ColorOf("#435671"), MinWidth = 146 };
        foreach (var t in new[] { "分类", "专题", "章节", "自动" })
        {
            var choice = new MenuItem { Header = t == "自动" ? "恢复自动判断" : t, IsChecked = n.custom ? n.type == t : t == "自动", Padding = new Thickness(9, 6, 9, 6) };
            choice.Click += async (_, _) => { if (!choice.IsChecked) await Change(new { op = "type", n.key, value = t }); };
            menu.Items.Add(choice);
        }
        GuardMenu(menu);
        menu.IsOpen = true;
    }
    void Column(string header, string field, int w = 0)
    {
        var c = new DataGridTextColumn { Header = header, Binding = new System.Windows.Data.Binding(field), Width = w == 0 ? new DataGridLength(1, DataGridLengthUnitType.Star) : new DataGridLength(w), MinWidth = w == 0 ? 270 : 40 };
        if (field == "Mark")
        {
            var style = new Style(typeof(TextBlock));
            style.Setters.Add(new Setter(TextBlock.ForegroundProperty, ColorOf("#8FB7FF")));
            foreach (var (value, color) in new[] { ("新增", "#61E5B3"), ("修改", "#FFBC70"), ("失效", "#FF7777"), ("未引用", "#FFBC70") })
            {
                var t = new DataTrigger { Binding = new System.Windows.Data.Binding("status"), Value = value };
                t.Setters.Add(new Setter(TextBlock.ForegroundProperty, ColorOf(color))); style.Triggers.Add(t);
            }
            c.ElementStyle = style;
        }
        Table.Columns.Add(c);
    }
    void Browse(string k, IEnumerable<Item>? result = null, string label = "")
    {
        filtered = result != null;
        if (folders.TryGetValue(k, out var target) && !target.IsSelected)
        {
            building = true;
            try
            {
                // Selecting an invisible WPF item can expand its ancestors.
                var visible = target;
                for (var parent = target.Parent as TreeViewItem; parent != null; parent = parent.Parent as TreeViewItem)
                    if (!parent.IsExpanded) visible = parent;
                visible.IsSelected = true;
            }
            finally { building = false; }
        }
        current = k; Page("notes", result != null ? label : k == "" ? "posts" : "posts  /  " + k.Replace("/", "  /  "));
        upButton = Tool("↑ 上级", () => Browse(k.Contains('/') ? k[..k.LastIndexOf('/')] : ""));
        upButton.AllowDrop = true;
        upButton.PreviewDragEnter += Over;
        upButton.PreviewDragOver += Over;
        upButton.PreviewDragLeave += (_, _) => ClearDrag();
        upButton.PreviewDrop += (_, e) => { RejectDrop(upButton, e); ClearDrag(); RestoreTree(); };
        Tool("导入文件", () => Import(false)); Tool("导入目录", () => Import(true));
        Tool("新建笔记", () => Create(false)); Tool("新建目录", () => Create(true));
        Tool("新增与修改", () => Browse("", data.items.Where(x => x.status != ""), "新增与修改"));
        Tool("打开目录", () => Open(FileAt(k)));
        Column(result == null ? "名称" : "完整路径", result == null ? "Label" : "key"); Table.Columns.Add(new DataGridTemplateColumn { Header = "类型", CellTemplate = (DataTemplate)FindResource("TypePicker"), Width = 102 }); Column("状态", "Mark", 75);
        Column("发布 · Git", "published", 150); Column("修改 · Git", "modified", 150); Column("大小", "size", 86);
        Table.ItemsSource = (result ?? data.items.Where(x => x.Parent == k)).ToArray();
        var menu = Table.ContextMenu = new ContextMenu();
        GuardMenu(menu);
        void Add(string label, Action act) { var item = new MenuItem { Header = label }; item.Click += (_, _) => act(); menu.Items.Add(item); }
        Add("打开", OpenItem); Add("用记事本打开正文", Edit); Add("重命名    F2", Rename);
        Add("导入文件替换正文", () => { if (Selected?.file.Length > 0) Import(false, true); });
        menu.Items.Add(new Separator());
        foreach (var t in new[] { "分类", "专题", "章节", "自动" }) Add("设为" + t, () => { if (Selected is { } n) _ = Change(new { op = "type", n.key, value = t }); });
        menu.Items.Add(new Separator()); Add("移到系统回收站    Delete", Delete);
        Hint.Text = "悬停文件夹进入，悬停「上级」返回   ·   行边缘排序   ·   拖到文章上替换   ·   Ctrl+Z 撤销";
    }
    void ShowAssets(string f)
    {
        filter = f; Page("assets", "资源管理");
        foreach (var v in new[] { "全部", "未引用", "重复", "失效" }) Tool(v, () => ShowAssets(v == "全部" ? "" : v));
        Tool("查看引用", () => { if (Selected is { } x) MessageBox.Show(x.detail, "资源引用"); });
        Tool("清理选中项", Delete);
        Column("资源路径", "key"); Column("状态", "Mark", 150); Column("引用", "count", 72); Column("大小", "size", 95);
        Table.ItemsSource = data.assets.Where(x => f == "" || x.status == f || (f == "重复" && x.duplicate)).ToArray();
        Hint.Text = "双击查看引用位置   ·   Ctrl 多选   ·   仅可清理未引用文件，重复资源不会自动合并";
    }
    void ShowStats()
    {
        Page("stats", "数据概览"); Cards.Children.Clear();
        void Line(string text, int font = 15, string color = "#C1CEE1") => Cards.Children.Add(new TextBlock { Text = text, Foreground = ColorOf(color), FontSize = font, Margin = new Thickness(4, 10, 0, 8), TextWrapping = TextWrapping.Wrap });
        var a = data.assets; var files = a.Where(x => x.status != "失效").ToArray();
        Line($"{data.items.Count(x => x.file != "")} 篇笔记     {data.words:N0} 个非空字符     {files.Length} 个资源     {data.total}", 21, "#74E4C2");
        Line(string.Join("      ", data.items.GroupBy(x => x.type).Select(g => g.Key + "  " + g.Count())));
        Line($"未引用 {a.Count(x => x.count == 0)}    重复文件 {a.Count(x => x.duplicate)}    失效引用目标 {a.Count(x => x.status == "失效")}");
        Line(string.Join("     ", files.GroupBy(x => Path.GetExtension(x.name)).Select(g => $"{g.Key}  {g.Count()} 个  {g.Sum(x => x.length) / 1048576.0:F1} MB")));
        Line("各目录的笔记数", 18, "#91BAFF");
        foreach (var n in data.items.Where(x => x.type is "分类" or "专题").OrderBy(x => x.key))
        {
            var count = data.items.Count(x => x.file != "" && (x.key == n.key || x.key.StartsWith(n.key + "/")));
            Line($"{n.key}     {count} 篇");
            Cards.Children.Add(new Border { Height = 5, HorizontalAlignment = HorizontalAlignment.Left, Width = 500.0 * count / Math.Max(1, data.items.Length), Background = ColorOf("#518DFB") });
        }
    }

    void Selection(object s, SelectionChangedEventArgs e)
    {
        Details.Text = Selected is not { } x ? "" : mode == "assets" ? x.detail : x.key + "   ·   " + x.type + (x.file != "" ? $"   ·   {x.words} 字符   ·   ID  {x.id}" : "");
    }
    void DoubleClick(object s, MouseButtonEventArgs e) { if (Ancestor<Button>(e.OriginalSource) == null && Ancestor<DataGridRow>(e.OriginalSource) != null) OpenItem(); }
    void OpenItem() { if (Selected is not { } n) return; if (mode == "assets") MessageBox.Show(n.detail, "引用位置"); else if (n.folder) Browse(n.key); else Edit(); }
    void Edit() { if (Selected?.file.Length > 0) Open("notepad.exe", FileAt(Selected.file)); }
    void Shortcuts(object s, KeyEventArgs e) { if (e.Key == Key.Delete) Delete(); else if (e.Key == Key.F2 && mode == "notes") Rename(); }
    void FindKey(object s, KeyEventArgs e) { if (e.Key == Key.Enter) Search(s, e); }
    void Search(object s, RoutedEventArgs e)
    {
        var text = Query.Text.Trim();
        if (busy || data == null) return;
        if (mode == "assets") { ShowAssets(""); Table.ItemsSource = data.assets.Where(x => x.key.Contains(text, StringComparison.OrdinalIgnoreCase)).ToArray(); return; }
        if (text == "") { Browse(""); return; }
        _ = Do(async () =>
        {
            var r = await Call(new { op = "search", text }); var keys = r["keys"]!.Deserialize<string[]>()!;
            Browse("", data.items.Where(x => keys.Contains(x.key) || x.key.Contains(text, StringComparison.OrdinalIgnoreCase)), "搜索 · " + text);
        });
    }
    void Create(bool folder)
    {
        var name = Interaction.InputBox("输入名称", folder ? "新建目录" : "新建笔记").Trim();
        if (name != "") _ = Change(new { op = "create", key = current, folder, name });
    }
    void Rename()
    {
        if (Selected is not { } n) return;
        var name = Interaction.InputBox("输入新名称，不含扩展名。同名子目录将一起重命名。", "重命名", n.name).Trim();
        if (name != "" && name != n.name) _ = Change(new { op = "move", n.key, parent = n.Parent, name });
    }
    void Delete()
    {
        if (Selected is not { } n) return;
        if (mode == "assets")
        {
            var files = Table.SelectedItems.Cast<Item>().Select(x => x.key).ToArray();
            if (Confirm($"将选中的 {files.Length} 个未引用资源移入 Windows 回收站？")) _ = Change(new { op = "clean", files });
        }
        else if (Confirm("移入 Windows 回收站？\n" + n.key + (n.folder ? "\n包含同名正文、全部子目录和其中的资源。" : ""))) _ = Change(new { op = "delete", n.key });
    }
    void Import(bool folder, bool replace = false)
    {
        string[] files;
        if (folder) { var d = new OpenFolderDialog(); if (d.ShowDialog(this) != true) return; files = [d.FolderName]; }
        else { var d = new OpenFileDialog { Multiselect = !replace, Filter = "Markdown|*.md;*.mdx" }; if (d.ShowDialog(this) != true) return; files = d.FileNames; }
        _ = Change(new { op = "import", files, key = replace ? Selected!.key : current, replace });
    }
    static T? Ancestor<T>(object? obj) where T : FrameworkElement
    {
        var d = obj as DependencyObject;
        while (d != null) { if (d is T a) return a; d = d is Visual ? VisualTreeHelper.GetParent(d) : (d as FrameworkContentElement)?.Parent; }
        return null;
    }
    (Control Owner, Item Item, Point Origin)? pending;
    Item? activeDrag;
    void CancelPress() => pending = null;
    void GuardMenu(ContextMenu menu)
    {
        menu.Opened += (_, _) => CancelPress();
        menu.Closed += (_, _) => CancelPress();
    }
    void StartDrag(object sender, MouseButtonEventArgs e)
    {
        CancelPress();
        if (busy || mode != "notes" || e.ChangedButton != MouseButton.Left ||
            e.ClickCount > 1 || e.RightButton == MouseButtonState.Pressed ||
            Table.ContextMenu?.IsOpen == true || Ancestor<ButtonBase>(e.OriginalSource) != null) return;
        if (Ancestor<DataGridRow>(e.OriginalSource)?.Item is Item row)
            pending = (Table, row, e.GetPosition(this));
        else if (Ancestor<TreeViewItem>(e.OriginalSource)?.Tag is Item node && node.key.Length > 0)
            pending = (Tree, node, e.GetPosition(this));
    }
    Item? TakeDrag(Control owner, Point position, bool leftOnly)
    {
        if (pending is not { } press) return null;
        if (!leftOnly || busy || mode != "notes" || press.Owner != owner || Table.ContextMenu?.IsOpen == true)
        {
            CancelPress();
            return null;
        }
        var movement = position - press.Origin;
        if (Math.Abs(movement.X) < Math.Max(7, SystemParameters.MinimumHorizontalDragDistance) &&
            Math.Abs(movement.Y) < Math.Max(7, SystemParameters.MinimumVerticalDragDistance)) return null;
        CancelPress();
        return press.Item;
    }
    void Drag(object sender, MouseEventArgs e)
    {
        var item = TakeDrag((Control)sender, e.GetPosition(this),
            e.LeftButton == MouseButtonState.Pressed && e.RightButton == MouseButtonState.Released);
        if (item == null) return;
        activeDrag = item;
        try { DragDrop.DoDragDrop((Control)sender, new DataObject(typeof(Item), item), DragDropEffects.Move); }
        finally { activeDrag = null; CancelPress(); ClearDrag(); RestoreTree(); }
    }
    async Task CheckTreeState()
    {
        if (folders.Any(p => p.Value.IsExpanded != (p.Key == ""))) throw new Exception("默认目录状态错误");
        var child = folders.Keys.FirstOrDefault(k => k.Contains('/'));
        if (child == null) return;
        var top = child.Split('/')[0];
        folders[top].IsExpanded = true;
        folders[child].IsExpanded = true;
        folders[top].IsExpanded = false;
        folders[""].IsExpanded = false;
        await Refresh(false);
        if (folders[""].IsExpanded || folders[top].IsExpanded || !folders[child].IsExpanded) throw new Exception("刷新丢失目录状态");
        MoveTreeState(top, "test-parent");
        expanded.Clear(); LoadTreeState();
        if (!expanded.SetEquals(new[] { "test-parent" + child[top.Length..] })) throw new Exception("重启或移动后展开状态错误");
        expanded = new() { "" }; File.Delete(treeFile);
        await Refresh(false);
    }
    void CheckDragGestures()
    {
        // Exercise the real routed input handlers without moving files or the system pointer.
        var menu = Table.ContextMenu;
        foreach (var item in Table.Items.Cast<Item>().GroupBy(x => x.folder).Select(g => g.First()))
        {
            Table.ScrollIntoView(item);
            Table.UpdateLayout();
            if (Table.ItemContainerGenerator.ContainerFromItem(item) is not DataGridRow row)
                throw new Exception("找不到拖动测试行");
            void MouseEvent(RoutedEvent evt, MouseButton button) =>
                row.RaiseEvent(new MouseButtonEventArgs(Mouse.PrimaryDevice, Environment.TickCount, button) { RoutedEvent = evt });
            void Press() => MouseEvent(Mouse.PreviewMouseDownEvent, MouseButton.Left);
            void ExpectCanceled()
            {
                if (TakeDrag(Table, new Point(10000, 10000), true) != null)
                    throw new Exception("关闭菜单后仍可触发上一次的拖动");
            }
            Press();
            MouseEvent(Mouse.PreviewMouseUpEvent, MouseButton.Left);
            ExpectCanceled();
            Press();
            MouseEvent(Mouse.PreviewMouseDownEvent, MouseButton.Right);
            ExpectCanceled();
            Press();
            menu.RaiseEvent(new RoutedEventArgs(ContextMenu.OpenedEvent));
            ExpectCanceled();
            Press();
            menu.RaiseEvent(new RoutedEventArgs(ContextMenu.ClosedEvent));
            ExpectCanceled();
            Press();
            if (TakeDrag(Table, new Point(10000, 10000), false) != null)
                throw new Exception("未按住左键时触发拖动");
            ExpectCanceled();
            Press();
            if (pending is not { } down || TakeDrag(Table, down.Origin, true) != null ||
                TakeDrag(Table, down.Origin + new Vector(32, 0), true) != item)
                throw new Exception("正常拖动检测失败");
            ExpectCanceled();
        }
    }
    readonly TextBlock tip = new() { Foreground = Brushes.White, Padding = new Thickness(12, 8, 12, 8) };
    readonly Popup popup = new() { AllowsTransparency = true, IsHitTestVisible = false, Placement = PlacementMode.Relative };
    Control? highlighted;
    readonly System.Windows.Threading.DispatcherTimer hoverTimer = new() { Interval = TimeSpan.FromMilliseconds(700) };
    readonly List<TreeViewItem> openedForDrag = new();
    Control? hovered;
    Button upButton = null!;
    bool returnedUp;
    Item? ParentFolder()
    {
        var key = previewFolder?.key ?? current;
        if (key == "" || !folders.TryGetValue(key, out var node)) return null;
        return (node.Parent as TreeViewItem)?.Tag as Item;
    }
    Item? previewFolder;
    System.Collections.IEnumerable? originalRows;
    string originalTitle = "", originalHint = "";
    Point? entryPoint;
    Point dragPosition;
    Item? hoveredFolder;
    bool previewing;

    void StopHover()
    {
        hoverTimer.Stop();
        hovered = null;
        hoveredFolder = null;
    }
    void TrackHover(Control? target)
    {
        var folder = target switch
        {
            Button b when b == upButton && !returnedUp => ParentFolder(),
            TreeViewItem { IsExpanded: false, HasItems: true, Tag: Item t } => t,
            DataGridRow { Item: Item { folder: true } r } => r,
            _ => null
        };
        if (target == hovered && folder == hoveredFolder) return;
        StopHover();
        if (busy || mode != "notes" || folder == null) return;
        if (activeDrag is { } src && (folder.key == src.key || folder.key.StartsWith(src.key + "/", StringComparison.Ordinal))) return;
        hovered = target;
        hoveredFolder = folder;
        hoverTimer.Start();
    }
    void ExpandHovered(object? sender, EventArgs e)
    {
        var target = hovered;
        var folder = hoveredFolder;
        StopHover();
        if (busy || target == null || folder == null || !target.IsVisible || target != highlighted) return;
        if (target == upButton || target is DataGridRow)
        {
            if (target is DataGridRow row && !ReferenceEquals(row.Item, folder)) return;
            if (target == upButton && !ReferenceEquals(ParentFolder(), folder)) return;
            if (previewFolder == null)
            {
                originalRows = Table.ItemsSource;
                originalTitle = TitleText.Text;
                originalHint = Hint.Text;
            }
            previewFolder = folder;
            entryPoint = dragPosition;
            if (target == upButton)
            {
                returnedUp = true;
                tip.Text = "已返回上级  ·  移回列表继续拖动";
            }
            else ClearDrag();
            TitleText.Text = folder.key == "" ? "posts" : "posts  /  " + folder.key.Replace("/", "  /  ");
            TitleText.ToolTip = TitleText.Text;
            Hint.Text = "在列表空白处松开放入当前目录   ·   悬停文件夹进入，悬停「上级」返回   ·   Esc 取消";
            Table.ItemsSource = data.items.Where(x => x.Parent == folder.key).ToArray();
            if (Table.Items.Count > 0) Table.ScrollIntoView(Table.Items[0]);
            return;
        }
        if (target is not TreeViewItem tree || tree.IsExpanded) return;
        previewing = true;
        try
        {
            openedForDrag.Add(tree);
            tree.IsExpanded = true;
        }
        finally { previewing = false; }
    }
    void RestoreTree()
    {
        if (previewFolder != null)
        {
            previewFolder = null; entryPoint = null;
            Table.ItemsSource = originalRows; originalRows = null;
            TitleText.Text = originalTitle; TitleText.ToolTip = originalTitle;
            Hint.Text = originalHint;
        }
        previewing = true;
        try
        {
            for (int i = openedForDrag.Count - 1; i >= 0; i--) openedForDrag[i].IsExpanded = false;
            openedForDrag.Clear();
        }
        finally { previewing = false; }
    }
    async Task CheckHoverExpansion()
    {
        var root = folders[""];
        var branch = folders.Values.FirstOrDefault(t => t != root && t.HasItems && t.Parent == root);
        if (branch == null) return;
        root.IsExpanded = false;
        highlighted = root;
        TrackHover(root);
        ClearDrag();
        await Task.Delay(850);
        if (root.IsExpanded) throw new Exception("移开鼠标后目录仍展开");
        foreach (var target in new[] { root, branch })
        {
            Tree.UpdateLayout();
            highlighted = target;
            TrackHover(target);
            await Task.Delay(350);
            if (target.IsExpanded) throw new Exception("展开过早");
            TrackHover(target);
            await Task.Delay(550);
            if (!target.IsExpanded || expanded.Count != 0) throw new Exception("逐层悬停展开或状态隔离失败");
        }
        ClearDrag(); RestoreTree();
        if (root.IsExpanded || branch.IsExpanded) throw new Exception("临时展开未还原");
        root.IsExpanded = true;
        File.Delete(treeFile);
        var original = Table.ItemsSource;
        var first = (Item)branch.Tag;
        var second = (Item)((TreeViewItem)branch.Items[0]).Tag;
        foreach (var folder in new[] { first, second })
        {
            Table.ScrollIntoView(folder); Table.UpdateLayout();
            if (Table.ItemContainerGenerator.ContainerFromItem(folder) is not DataGridRow row) throw new Exception("无法定位右侧文件夹");
            highlighted = row;
            TrackHover(row);
            await Task.Delay(850);
            if (previewFolder != folder || Table.Items.Cast<Item>().Any(x => x.Parent != folder.key))
                throw new Exception("右侧逐层展开失败");
        }
        foreach (var parent in new[] { first.key, "" })
        {
            highlighted = upButton;
            TrackHover(upButton);
            await Task.Delay(850);
            TrackHover(upButton);
            if (previewFolder?.key != parent || hoverTimer.IsEnabled || Table.Items.Cast<Item>().Any(x => x.Parent != parent))
                throw new Exception("悬停上级应只返回一层");
            ClearDrag();
        }
        TrackHover(upButton);
        if (hoverTimer.IsEnabled || TitleText.Text != "posts") throw new Exception("根目录不应继续返回");
        RestoreTree(); Table.UpdateLayout();
        if (Table.ItemsSource != original || previewFolder != null) throw new Exception("未恢复原始目录");
    }
    void ClearDrag()
    {
        returnedUp = false;
        StopHover();
        popup.IsOpen = false;
        if (highlighted != null) { highlighted.ClearValue(Control.BorderThicknessProperty); highlighted.ClearValue(Control.BorderBrushProperty); highlighted = null; }
    }
    object? Plan(object sender, DragEventArgs e, out string text, out string color, out int line)
    {
        text = "禁止放置"; color = "#B34047"; line = 0;
        if (busy || mode != "notes") return null;
        if (sender == upButton)
        {
            text = returnedUp ? "已返回上级  ·  移回列表继续拖动" : ParentFolder() == null ? "已在 posts 根目录" : "悬停返回上级  ·  请保持按住鼠标";
            color = "#2565CF";
            return null;
        }
        var row = Ancestor<DataGridRow>(e.OriginalSource);
        var n = row?.Item as Item ?? Ancestor<TreeViewItem>(e.OriginalSource)?.Tag as Item;
        var parent = sender == Table ? previewFolder?.key ?? current : "";
        // A newly displayed row under a stationary cursor must never be a replacement target.
        if (sender == Table && previewFolder != null)
        {
            if (entryPoint != null || n?.folder != true) n = null;
        }
        if (e.Data.GetData(DataFormats.FileDrop) is string[] files)
        {
            bool replace = n != null && !n.folder;
            if (replace && (files.Length != 1 || Directory.Exists(files[0]))) return null;
            var key = n?.key ?? parent;
            color = replace ? "#B65B16" : "#09795D";
            text = replace ? "替换文件名和正文 · 保留 ID  →  " + key : "导入到 posts/" + key + "  ·  同名检查";
            return new { op = "import", files, key, replace };
        }
        if (activeDrag is not Item src || e.Data.GetData(typeof(Item)) is not Item dragged || dragged != src || src == n) return null;
        if (previewFolder == null && row != null && n != null && src.Parent == n.Parent)
        {
            double y = e.GetPosition(row).Y;
            if (y < 11 || y > row.ActualHeight - 11 || !n.folder)
            {
                bool after = y > row.ActualHeight / 2;
                line = after ? 1 : -1; color = "#2565CF"; text = "调整顺序  →  " + n.name + (after ? " 后" : " 前");
                return new { op = "sort", src.key, target = n.key, after };
            }
        }
        if (n != null && !n.folder) return null;
        parent = n?.key ?? parent;
        if (parent == src.Parent || parent.StartsWith(src.key + "/") || parent == src.key) return null;
        text = "移动到 posts/" + parent; color = "#2565CF";
        return new { op = "move", src.key, parent, src.name };
    }
    void Over(object sender, DragEventArgs e)
    {
        e.Handled = true;
        dragPosition = e.GetPosition(this);
        if (entryPoint is Point p0 && (p0 - dragPosition).Length >= 7) entryPoint = null;
        var plan = Plan(sender, e, out var text, out var color, out int line);
        e.Effects = plan == null ? DragDropEffects.None : e.Data.GetDataPresent(DataFormats.FileDrop) ? DragDropEffects.Copy : DragDropEffects.Move;
        var p = e.GetPosition(this); tip.Text = text; tip.Background = ColorOf(color);
        popup.Child = tip; popup.PlacementTarget = this; popup.HorizontalOffset = p.X + 16; popup.VerticalOffset = p.Y + 20; popup.IsOpen = true;
        var next = sender == upButton ? upButton : (Control?)Ancestor<DataGridRow>(e.OriginalSource) ?? Ancestor<TreeViewItem>(e.OriginalSource);
        if (highlighted != null && highlighted != next) { highlighted.ClearValue(Control.BorderThicknessProperty); highlighted.ClearValue(Control.BorderBrushProperty); }
        highlighted = next;
        bool eligible = activeDrag != null || e.Data.GetDataPresent(DataFormats.FileDrop);
        TrackHover(eligible && line == 0 && (sender == upButton || next is TreeViewItem || (entryPoint == null && plan != null)) ? next : null);
        if (hovered is DataGridRow) tip.Text += "  ·  悬停进入";
        if (highlighted != null) { highlighted.BorderBrush = tip.Background; highlighted.BorderThickness = line == 0 ? new Thickness(2) : new Thickness(0, line < 0 ? 3 : 0, 0, line > 0 ? 3 : 0); }
    }
    void DropIt(object sender, DragEventArgs e)
    {
        var plan = Plan(sender, e, out _, out _, out _); ClearDrag(); RestoreTree(); e.Handled = true;
        if (plan != null) _ = Change(plan);
    }
    void Help(object s, RoutedEventArgs e) => MessageBox.Show(this, "拖入空白处或目录以增量导入。单个文件拖到文章上直接替换文件名与内容，保留身份。父文档可右键导入替换。\n\n内部拖到文件夹中间移动，拖到行上沿或下沿排序。点击左侧 posts 管理顶层笔记和类型，拖到 posts 可移回根目录。拖动时悬停右侧文件夹行中间约 0.7 秒可逐层进入，悬停「上级」约 0.7 秒返回一层，移开再悬停可继续返回。左侧目录也可临时展开。Esc 取消。\n\n双击名称打开，单击类型列选择分类、专题、章节或恢复自动判断或用记事本编辑，F2 重命名，Delete 移入系统回收站。外部改动后点刷新。\n\n撤销修改（Ctrl+Z）逐步恢复管理器操作，提交后清空。提交并推送会同步 main。点击发布才会运行 GitHub Actions。非 main、分离 HEAD、冲突、暂存或落后时请用 Git 处理。", "操作说明");
    void CommitClick(object s, RoutedEventArgs e)
    {
        var state = data.state;
        var issues = data.assets.Count(a => a.status == "失效");
        string? message = null;
        if (state.flags.Count > 0)
        {
            var dialog = new CommitDialog(this, state, issues);
            if (dialog.ShowDialog() != true) return;
            message = dialog.Message.Text.Trim();
        }
        else if (!Confirm($"将已有的 {state.ahead} 个提交推送到 main？不会创建新提交或发布网站。")) return;
        _ = Change(new { op = "commit", state.head, message });
    }
    const string Workflow = "https://github.com/Trite-Jia/EasyBlog/actions/workflows/pages.yml";
    const string Api = "https://api.github.com/repos/Trite-Jia/EasyBlog/actions";
    static async Task<string> Authentication()
    {
        foreach (var key in new[] { "GH_TOKEN", "GITHUB_TOKEN" })
            if (Environment.GetEnvironmentVariable(key) is string token && !string.IsNullOrWhiteSpace(token)) return token.Trim();
        // Let Git Credential Manager provide the GitHub account or open its login UI.
        var start = new ProcessStartInfo("git", "credential-manager get")
        {
            WorkingDirectory = Root,
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardInput = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            StandardInputEncoding = new UTF8Encoding(false)
        };
        using var p = Process.Start(start)!;
        var output = p.StandardOutput.ReadToEndAsync();
        var errors = p.StandardError.ReadToEndAsync();
        await p.StandardInput.WriteAsync("protocol=https\nhost=github.com\n\n");
        p.StandardInput.Close();
        await p.WaitForExitAsync();
        await errors;
        var line = (await output).Split('\n').FirstOrDefault(x => x.StartsWith("password=", StringComparison.Ordinal));
        if (p.ExitCode != 0 || line == null) throw new Exception("GitHub 登录未完成。可点击状态栏前往 Actions 手动发布。");
        return line[9..].Trim();
    }
    void PublishClick(object s, RoutedEventArgs e)
    {
        if (publishing || !Confirm("运行 GitHub Actions，发布远程 main 的 " + data.state.head[..8] + " 版本？")) return;
        _ = Do(async () =>
        {
            ActionText.Text = Status.Text = "正在核对版本并请求发布…";
            url = Workflow; Deploy.Text = "查看 Actions ↗";
            var sha = data.state.head;
            await Call(new { op = "publish", head = sha });
            var ticket = Guid.NewGuid().ToString("N")[..12];
            var http = new HttpClient(new HttpClientHandler { AllowAutoRedirect = false }) { Timeout = TimeSpan.FromSeconds(25) };
            try
            {
                http.DefaultRequestHeaders.UserAgent.ParseAdd("EasyBlog-Manager/1.0");
                http.DefaultRequestHeaders.Authorization = new("Bearer", await Authentication());
                var body = JsonSerializer.Serialize(new { @ref = "main", inputs = new { revision = sha, request_id = ticket } });
                using var response = await http.PostAsync(Api + "/workflows/pages.yml/dispatches", new StringContent(body, Encoding.UTF8, "application/json"));
                if (!response.IsSuccessStatusCode) throw new Exception("GitHub 未接受发布请求（" + (int)response.StatusCode + "）。请确认账号有 Actions 写入权限，或点击状态栏前往 Actions。");
                var text = await response.Content.ReadAsStringAsync();
                string? id = string.IsNullOrWhiteSpace(text) ? null : JsonNode.Parse(text)?["workflow_run_id"]?.ToString();
                Status.Text = "已请求发布 " + sha[..8];
                publishing = true;
                _ = Watch(http, ticket, id);
            }
            catch { http.Dispose(); throw; }
        });
    }
    void Visit(object s, MouseButtonEventArgs e) { if (url != "") Open(url); }
    async Task Watch(HttpClient http, string ticket, string? id)
    {
        Deploy.Text = "等待 GitHub Actions ↗";
        try
        {
            for (int i = 0; i < 30; i++)
            {
                await Task.Delay(10000);
                try
                {
                    if (id == null)
                    {
                        var list = JsonNode.Parse(await http.GetStringAsync(Api + "/workflows/pages.yml/runs?event=workflow_dispatch&per_page=20"));
                        id = list?["workflow_runs"]?.AsArray().FirstOrDefault(x => x?["display_title"]?.ToString() == "Publish EasyBlog " + ticket)?["id"]?.ToString();
                        if (id == null) continue;
                    }
                    url = "https://github.com/Trite-Jia/EasyBlog/actions/runs/" + id;
                    var run = JsonNode.Parse(await http.GetStringAsync(Api + "/runs/" + id));
                    if (run?["status"]?.ToString() == "completed")
                    {
                        Deploy.Text = run["conclusion"]?.ToString() == "success" ? "发布成功 ↗" : "发布未成功 · 查看日志 ↗";
                        return;
                    }
                    Deploy.Text = "GitHub 正在部署 ↗";
                }
                catch (HttpRequestException) { }
                catch (TaskCanceledException) { }
                catch (JsonException) { }
            }
            Deploy.Text = "未确认结果 · 查看 Actions ↗";
        }
        finally { http.Dispose(); publishing = false; Publish.IsEnabled = !busy && data?.state.publish == true; }
    }
}
