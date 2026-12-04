import Foundation

/// Insert presentation boundaries only: never summarize or replace employer text.
enum JobDescriptionLayout {
    static func paragraphs(_ source: String) -> [String] {
        var text = source.replacingOccurrences(of: "\r\n", with: "\n").replacingOccurrences(of: "\r", with: "\n")
        // Some source feeds collapse block-level HTML into one long line. Known
        // labels restore readable boundaries without inventing missing sections.
        let labels = #"(?i)(?<!\S)(Location:|Client:|Schedule:|Pay:|Salary:|Employment Type:|What You'll Do|What We’re Looking For|What We're Looking For|Responsibilities:|Requirements:|Qualifications:|Benefits:|工作地点[：:]|工作時間[：:]|工作时间[：:]|工作职责[：:]|岗位要求[：:]|任职要求[：:]|薪资待遇[：:]|福利待遇[：:])"#
        text = text.replacingOccurrences(of: labels, with: "\n\n$1", options: .regularExpression)
        let blocks = text.components(separatedBy: .newlines).map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty }
        return blocks.flatMap { block -> [String] in
            guard block.count > 450 else { return [block] }
            // Chinese sentence endings and English sentence boundaries. A decimal
            // salary, U.S. abbreviation, or URL is not a paragraph boundary.
            let separated = block.replacingOccurrences(of: #"(?<=[。！？；])|(?<=[.!?])\s+(?=[A-Z][a-z])"#, with: "\n", options: .regularExpression)
            var output: [String] = [], current = ""
            for sentence in separated.components(separatedBy: .newlines).filter({ !$0.isEmpty }) {
                if !current.isEmpty && current.count + sentence.count > 450 { output.append(current); current = "" }
                current += (current.isEmpty ? "" : " ") + sentence
            }
            if !current.isEmpty { output.append(current) }
            return output
        }
    }
}
