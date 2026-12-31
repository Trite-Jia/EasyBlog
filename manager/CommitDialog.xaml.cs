using System.Windows;
using System.Windows.Controls;

namespace Manager;

public partial class CommitDialog : Window
{
    public CommitDialog(MainWindow owner, Git state, int issues)
    {
        Owner = owner;
        Resources[typeof(Button)] = owner.FindResource(typeof(Button));
        InitializeComponent();
        Summary.Text = $"提交 {state.flags.Count} 个文件" + (state.ahead > 0 ? $"，另有 {state.ahead} 个提交待推送" : "");
        if (issues > 0) Warning.Text = $"检测到 {issues} 个失效资源，请在资源管理中核对。";
        else Warning.Visibility = Visibility.Collapsed;
        Files.Text = string.Join("\n", state.flags.Select(x => x.Value + "    " + x.Key));
        Message.Text = $"更新笔记与目录（{state.flags.Count} 个文件）";
        Message.TextChanged += (_, _) => Submit.IsEnabled = !string.IsNullOrWhiteSpace(Message.Text);
        Loaded += (_, _) => { Message.Focus(); Message.SelectAll(); };
    }

    void SubmitClick(object sender, RoutedEventArgs e) => DialogResult = true;
}
