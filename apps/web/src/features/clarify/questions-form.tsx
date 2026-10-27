import type { Question } from "@crafter/shared/client";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { SubmittedAnswer } from "@/lib/api/types";
import { cn } from "@/lib/cn";

type QuestionsFormProps = {
  title: string;
  hint: string;
  questions: Question[];
  sending: boolean;
  error: string | null;
  onSubmit: (answers: SubmittedAnswer[]) => void;
};

type FieldProps = { question: Question; value: string; onChange: (value: string) => void };

function QuestionField({ question, value, onChange }: FieldProps) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">{question.question}</legend>
      {question.options ? (
        <div className="flex flex-wrap gap-2">
          {question.options.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={value === option}
              onClick={() => onChange(value === option ? "" : option)}
              className={cn(
                "rounded-full border border-border px-3 py-1 text-sm hover:bg-muted",
                value === option && "border-brand bg-brand/10 font-medium text-brand hover:bg-brand/15",
              )}
            >
              {option}
            </button>
          ))}
        </div>
      ) : null}
      <Input
        aria-label={question.question}
        value={value}
        maxLength={2_000}
        onChange={(event) => onChange(event.target.value)}
        placeholder={question.options ? "Or write your own" : "Your answer"}
      />
    </fieldset>
  );
}

export function QuestionsForm({ title, hint, questions, sending, error, onSubmit }: QuestionsFormProps) {
  const [values, setValues] = useState<Record<string, string>>({});
  const answers = questions.flatMap(({ id }) => {
    const answer = values[id]?.trim();
    return answer ? [{ questionId: id, answer }] : [];
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (answers.length > 0 && !sending) onSubmit(answers);
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <div>
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="text-sm text-muted-foreground">{hint}</p>
      </div>
      {questions.map((question) => (
        <QuestionField
          key={question.id}
          question={question}
          value={values[question.id] ?? ""}
          onChange={(value) => setValues((current) => ({ ...current, [question.id]: value }))}
        />
      ))}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" disabled={sending} onClick={() => onSubmit([])}>
          Skip
        </Button>
        <Button type="submit" variant="brand" disabled={sending || answers.length === 0}>
          {sending ? "Sending…" : "Continue"}
        </Button>
      </div>
    </form>
  );
}
