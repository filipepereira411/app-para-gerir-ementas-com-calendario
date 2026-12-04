using System;
using System.Diagnostics;
using System.IO;

// Launcher simples: abre a aplicação no browser predefinido do Windows.
// Argumentos opcionais: ementas | calendario | nome de um ficheiro .html
class Lancador
{
    [STAThread]
    static void Main(string[] args)
    {
        string diretorio = AppDomain.CurrentDomain.BaseDirectory;
        string pagina = "index.html";

        if (args.Length > 0 && !string.IsNullOrWhiteSpace(args[0]))
        {
            string arg = args[0].Trim().ToLowerInvariant();
            if (arg == "ementas") pagina = "ementas.html";
            else if (arg == "calendario" || arg == "calendário") pagina = "calendario.html";
            else if (arg.EndsWith(".html")) pagina = Path.GetFileName(args[0]);
        }

        string caminho = Path.Combine(diretorio, pagina);
        if (!File.Exists(caminho))
        {
            caminho = Path.Combine(diretorio, "index.html");
        }
        if (!File.Exists(caminho)) return;

        Process.Start(new ProcessStartInfo(new Uri(caminho).AbsoluteUri)
        {
            UseShellExecute = true
        });
    }
}
