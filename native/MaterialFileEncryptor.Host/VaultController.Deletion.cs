using System.Text.Json;
using MaterialFileEncryptor.Core;

namespace MaterialFileEncryptor.Host;

internal sealed partial class VaultController
{
    private object DeleteFiles(JsonElement args)
    {
        if(!args.TryGetProperty("ids",out var selected)||selected.ValueKind!=JsonValueKind.Array||selected.GetArrayLength() is <1 or >1000)
            throw new ArgumentException("Choose between one and 1000 files.");
        var ids=selected.EnumerateArray().Select(value=>value.ValueKind==JsonValueKind.String?value.GetString()??string.Empty:string.Empty).ToArray();
        if(ids.Any(string.IsNullOrWhiteSpace)||ids.Distinct(StringComparer.Ordinal).Count()!=ids.Length)
            throw new ArgumentException("Choose between one and 1000 unique files.");
        if(!args.TryGetProperty("skipRecycleBin",out var skipValue)||skipValue.ValueKind is not (JsonValueKind.True or JsonValueKind.False))
            throw new ArgumentException("Choose whether the deleted files should enter the Recycle Bin.");
        var skipRecycleBin=skipValue.GetBoolean();

        var adapter=fileSystem??throw new InvalidOperationException("Mount the drive before deleting files.");
        var failedIds=adapter.DeleteManyById(ids,skipRecycleBin,driveLetter+Path.DirectorySeparatorChar);
        Status();
        return new { requestedCount=ids.Length,deletedCount=ids.Length-failedIds.Count,failedIds };
    }
}
