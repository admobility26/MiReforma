import Foundation

/// Same user-selected folder and filename as v1. Back up exact bytes before every overwrite.
struct ReformaStore {
    let folder: URL
    private var file: URL { folder.appendingPathComponent("registro_reforma.json") }
    func load() throws -> String? {
        guard FileManager.default.fileExists(atPath: file.path) else { return nil }
        return try String(contentsOf: file, encoding: .utf8)
    }
    func save(_ content: String, expected: String?) throws {
        func problem(_ message: String) -> NSError {
            NSError(domain: "MiReforma", code: 2, userInfo: [NSLocalizedDescriptionKey: message])
        }
        guard let bytes = content.data(using: .utf8),
              let object = try JSONSerialization.jsonObject(with: bytes) as? [String: Any],
              object["app"] as? String == "mi-reforma-chrome",
              let schema = object["schema"] as? Int, [1, 2].contains(schema),
              object["expenses"] is [Any], object["adjustments"] is [Any] else {
            throw problem("El registro no tiene un formato válido; no se ha sobrescrito.")
        }
        // Refuse to overwrite edits made by another app/window since loading.
        guard try load() == expected else {
            throw problem("El registro ha cambiado en otra ventana. Vuelve a elegir la carpeta antes de guardar.")
        }
        if FileManager.default.fileExists(atPath: file.path) {
            let backups = folder.appendingPathComponent("copias", isDirectory: true)
            try FileManager.default.createDirectory(at: backups, withIntermediateDirectories: true)
            let name = "registro_\(Int(Date().timeIntervalSince1970))_\(UUID().uuidString).json"
            try FileManager.default.copyItem(at: file, to: backups.appendingPathComponent(name))
        }
        try bytes.write(to: file, options: .atomic)
    }
}
