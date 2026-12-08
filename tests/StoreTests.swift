import Foundation
@main struct StoreTests {
 static func main() throws {
  let fm = FileManager.default
  let folder = fm.temporaryDirectory.appendingPathComponent(UUID().uuidString)
  try fm.createDirectory(at: folder, withIntermediateDirectories: true)
  defer { try? fm.removeItem(at: folder) }
  let store = ReformaStore(folder: folder)
  let old = "{\"app\":\"mi-reforma-chrome\",\"schema\":1,\"expenses\":[],\"adjustments\":[],\"custom\":\"original\"}"
  let new = old.replacingOccurrences(of: "\"schema\":1", with: "\"schema\":2")
  let initial = try store.load(); assert(initial == nil)
  try store.save(old, expected: nil)
  try store.save(new, expected: old)
  let backups = try fm.contentsOfDirectory(at: folder.appendingPathComponent("copias"), includingPropertiesForKeys: nil)
  assert(backups.count == 1)
  let backup = try String(contentsOf: backups[0], encoding: .utf8); assert(backup == old)
  do { try store.save(old, expected: old); fatalError("Stale write accepted") } catch {}
  do { try store.save("{}", expected: new); fatalError("Invalid write accepted") } catch {}
  let saved = try store.load(); assert(saved == new)
  let finalBackups = try fm.contentsOfDirectory(at: folder.appendingPathComponent("copias"), includingPropertiesForKeys: nil); assert(finalBackups.count == 1)
  try fm.removeItem(at: folder.appendingPathComponent("copias"))
  try "blocking file".write(to: folder.appendingPathComponent("copias"), atomically: true, encoding: .utf8)
  do { try store.save(old, expected: new); fatalError("Backup failure allowed overwrite") } catch {}
  let afterFailure = try store.load(); assert(afterFailure == new)
  print("Store tests passed: v1 backup, v2 write, stale/invalid writes and backup failure refused")
 }
}
