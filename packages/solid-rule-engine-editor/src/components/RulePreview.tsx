import { createSignal } from 'solid-js';
import type { GeneratedRule } from '../utils/ruleGenerator';

interface RulePreviewProps {
  rule: GeneratedRule;
}

export function RulePreview(props: RulePreviewProps) {
  const [testData, setTestData] = createSignal(JSON.stringify({
    age: 30,
    name: "John Doe",
    email: "john@example.com",
    salary: 50000,
    department: "IT"
  }, null, 2));
  const [testResult, setTestResult] = createSignal<boolean | null>(null);

  const handleTest = () => {
    try {
      const data = JSON.parse(testData());
      const result = props.rule.executable(data);
      setTestResult(result);
    } catch (error) {
      console.error('Error testing rule:', error);
      setTestResult(null);
    }
  };

  return (
    <div class="rule-preview">
      <style>
        {`
          .rule-preview {
            padding: 20px;
            flex: 1;
            overflow-y: auto;
            border-bottom: 1px solid #ddd;
          }
          .preview-section {
            margin-bottom: 20px;
          }
          .section-title {
            font-size: 16px;
            font-weight: 600;
            margin-bottom: 10px;
            color: #2c3e50;
          }
          .rule-expression {
            background-color: #f5f5f5;
            padding: 15px;
            border-radius: 6px;
            font-family: 'Courier New', monospace;
            font-size: 13px;
            line-height: 1.6;
            white-space: pre-wrap;
            word-break: break-all;
            border: 1px solid #ddd;
          }
          .test-section {
            margin-top: 20px;
          }
          .test-input {
            width: 100%;
            min-height: 120px;
            padding: 12px;
            border: 1px solid #ddd;
            border-radius: 6px;
            font-family: 'Courier New', monospace;
            font-size: 12px;
            resize: vertical;
            margin-bottom: 10px;
          }
          .test-button {
            padding: 10px 20px;
            background-color: #3498db;
            color: white;
            border: none;
            border-radius: 4px;
            font-size: 14px;
            cursor: pointer;
            transition: background-color 0.2s;
          }
          .test-button:hover {
            background-color: #2980b9;
          }
          .test-result {
            margin-top: 10px;
            padding: 10px;
            border-radius: 4px;
            font-weight: 600;
          }
          .test-result.true {
            background-color: #d4edda;
            color: #155724;
          }
          .test-result.false {
            background-color: #f8d7da;
            color: #721c24;
          }
          .test-result.error {
            background-color: #fff3cd;
            color: #856404;
          }
        `}
      </style>

      <div class="preview-section">
        <div class="section-title">Generated Rule</div>
        <div class="rule-expression">
          {props.rule.expression || 'No rule generated yet'}
        </div>
      </div>

      <div class="test-section">
        <div class="section-title">Test Rule</div>
        <textarea
          class="test-input"
          placeholder="Enter test data JSON..."
          value={testData()}
          onInput={(e) => setTestData(e.currentTarget.value)}
        />
        <button class="test-button" onClick={handleTest}>
          Test Rule
        </button>
        {testResult() !== null && (
          <div class={`test-result ${testResult() ? 'true' : 'false'}`}>
            Result: {testResult() ? 'MATCH' : 'NO MATCH'}
          </div>
        )}
      </div>
    </div>
  );
}
