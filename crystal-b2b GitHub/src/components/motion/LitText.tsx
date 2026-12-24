import { Fragment, type CSSProperties } from "react";

interface LitTextProps {
  text: string;
  /** Номер первого слова в общем счёте сцены: слова загораются по порядку. */
  from: number;
}

export function countWords(text: string): number {
  return text.split(" ").length;
}

/**
 * Текст, который загорается по словам при прокрутке.
 *
 * Меняется только цвет слова, поэтому строки не переносятся заново и страница
 * не прыгает. Сколько слов уже горит, говорит переменная --lit на родителе;
 * без неё (нет скрипта, уменьшенное движение) горят все.
 */
export function LitText({ text, from }: LitTextProps) {
  return text.split(" ").map((word, index) => (
    <Fragment key={`${word}-${index}`}>
      {index > 0 ? " " : null}
      <span className="lit-word" style={{ "--word": from + index } as CSSProperties}>{word}</span>
    </Fragment>
  ));
}
