import { cn } from '@/lib/cn';

/** 한자 공책의 네모 칸. 글자 크기는 칸 너비에 맞춰 정해진다. */
export default function HanjaBox({ hanja, className, testId }: { hanja: string; className?: string; testId?: string }) {
  return (
    <div className={cn('hanja-box', className)}>
      <span data-testid={testId}>{hanja}</span>
    </div>
  );
}
