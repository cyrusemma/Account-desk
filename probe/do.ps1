param($what,$a,$b,$c,$d)
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type -Namespace W -Name U -MemberDefinition '[DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, int f, IntPtr e); [DllImport("user32.dll")] public static extern bool SetCursorPos(int x,int y); [DllImport("user32.dll")] public static extern void mouse_event(int f,int x,int y,int d,IntPtr e);'
$z=[IntPtr]::Zero
if($what -eq 'shot'){ $s=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $m=New-Object System.Drawing.Bitmap $s.Width,$s.Height; [System.Drawing.Graphics]::FromImage($m).CopyFromScreen(0,0,0,0,$m.Size); New-Item -ItemType Directory -Force shots|Out-Null; $t=New-Object System.Drawing.Bitmap $m,512,384; $q=New-Object IO.MemoryStream; $t.Save($q,[System.Drawing.Imaging.ImageFormat]::Jpeg); "PIC $a " + [Convert]::ToBase64String($q.ToArray()) }
if($what -eq 'drag'){ $a=[int]$a;$b=[int]$b;$c=[int]$c;$d=[int]$d; [W.U]::SetCursorPos($a,$b)|Out-Null;Start-Sleep -m 150;[W.U]::mouse_event(2,0,0,0,$z);Start-Sleep -m 100; 1..10|%{[W.U]::SetCursorPos([int]($a+($c-$a)*$_/10),[int]($b+($d-$b)*$_/10))|Out-Null;Start-Sleep -m 25};[W.U]::mouse_event(4,0,0,0,$z)}
if($what -eq 'dbl'){ [W.U]::SetCursorPos([int]$a,[int]$b)|Out-Null;Start-Sleep -m 100;1..2|%{[W.U]::mouse_event(2,0,0,0,$z);[W.U]::mouse_event(4,0,0,0,$z);Start-Sleep -m 60}}
if($what -eq 'snap'){ foreach($k in @(0x5B,0),@(0x25,1),@(0x25,3),@(0x5B,2)){[W.U]::keybd_event($k[0],0,$k[1],$z);Start-Sleep -m 60}}
