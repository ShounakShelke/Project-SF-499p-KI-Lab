import Foundation
import FoundationModels

struct BridgeInput: Codable {
    let system: String?
    let prompt: String
}

struct BridgeOutput: Codable {
    let ok: Bool
    let available: Bool
    let reason: String?
    let content: String?
}

@main
struct AppleFMBridge {
    static func main() async {
        let args = CommandLine.arguments
        let model = SystemLanguageModel.default

        if args.contains("--status") {
            let result = statusResult(for: model)
            printJSON(result)
            return
        }

        let inputData = FileHandle.standardInput.readDataToEndOfFile()
        guard let req = try? JSONDecoder().decode(BridgeInput.self, from: inputData) else {
            printJSON(BridgeOutput(
                ok: false,
                available: model.isAvailable,
                reason: "Invalid JSON payload on stdin.",
                content: nil
            ))
            exit(1)
        }

        let status = statusResult(for: model)
        guard status.available else {
            printJSON(status)
            exit(2)
        }

        do {
            let session = LanguageModelSession(
                model: model,
                instructions: req.system ?? "You are an academic research assistant. Be concise, accurate, and cite provided IDs."
            )
            let response = try await session.respond(to: Prompt(req.prompt))
            printJSON(BridgeOutput(
                ok: true,
                available: true,
                reason: nil,
                content: response.content
            ))
        } catch {
            printJSON(BridgeOutput(
                ok: false,
                available: true,
                reason: "Apple FoundationModels inference error: \(error.localizedDescription)",
                content: nil
            ))
            exit(3)
        }
    }

    static func statusResult(for model: SystemLanguageModel) -> BridgeOutput {
        switch model.availability {
        case .available:
            return BridgeOutput(ok: true, available: true, reason: "available", content: nil)
        case .unavailable(let reason):
            let desc: String
            switch reason {
            case .deviceNotEligible:
                desc = "deviceNotEligible (or restricted by sandbox/entitlement)"
            case .appleIntelligenceNotEnabled:
                desc = "appleIntelligenceNotEnabled"
            case .modelNotReady:
                desc = "modelNotReady"
            @unknown default:
                desc = "unavailable"
            }
            return BridgeOutput(ok: false, available: false, reason: desc, content: nil)
        @unknown default:
            return BridgeOutput(ok: false, available: false, reason: "unknown", content: nil)
        }
    }

    static func printJSON(_ output: BridgeOutput) {
        let encoder = JSONEncoder()
        if let data = try? encoder.encode(output), let text = String(data: data, encoding: .utf8) {
            print(text)
        }
    }
}
