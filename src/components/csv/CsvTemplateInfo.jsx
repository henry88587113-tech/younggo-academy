import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Download } from 'lucide-react';

const TEMPLATES = {
  'GAME-001': {
    name: '영어 단어 타이핑',
    required: ['game_code', 'question_type', 'question_text', 'answer'],
    optional: ['category', 'level', 'explanation'],
    csv: '\uFEFFgame_code,question_type,question_text,answer,category,level,explanation\n'
      + 'GAME-001,WORD_TYPING,사과,apple,VOCABULARY,초급,apple은 사과를 의미합니다.\n'
      + 'GAME-001,WORD_TYPING,학교,school,VOCABULARY,초급,\n',
  },
  'GAME-004': {
    name: '문장 어순 배열',
    required: ['game_code', 'question_type', 'question_text', 'answer', 'extra_data'],
    optional: ['category', 'level', 'explanation'],
    csv: '\uFEFFgame_code,question_type,question_text,answer,extra_data,category,level,explanation\n'
      + 'GAME-004,SENTENCE_ORDER,나는 학교에 간다,I go to school,"{""tokens"":[""I"",""go"",""to"",""school""]}",SENTENCE,초급,주어+동사+전치사+명사\n'
      + 'GAME-004,SENTENCE_ORDER,그는 책을 읽는다,He reads a book,"{""tokens"":[""He"",""reads"",""a"",""book""]}",SENTENCE,초급,\n',
  },
  'GAME-006': {
    name: '단어 뜻 객관식',
    required: ['game_code', 'question_type', 'question_text', 'answer', 'option_1', 'option_2', 'option_3', 'option_4'],
    optional: ['category', 'level', 'explanation'],
    csv: '\uFEFFgame_code,question_type,question_text,answer,option_1,option_2,option_3,option_4,category,level,explanation\n'
      + 'GAME-006,MULTIPLE_CHOICE,apple의 뜻은?,사과,사과,바나나,포도,수박,VOCABULARY,초급,사과는 과일입니다\n'
      + 'GAME-006,MULTIPLE_CHOICE,book의 뜻은?,책,책,연필,지우개,자,VOCABULARY,초급,\n',
  },
  'GAME-009': {
    name: '듣고 정답 선택',
    required: ['game_code', 'question_type', 'question_text', 'answer', 'option_1', 'option_2', 'option_3', 'option_4', 'audio_url'],
    optional: ['category', 'level', 'explanation'],
    csv: '\uFEFFgame_code,question_type,question_text,answer,option_1,option_2,option_3,option_4,audio_url,category,level,explanation\n'
      + 'GAME-009,LISTENING_CHOICE,음성을 듣고 알맞은 뜻을 고르세요,책,책,연필,지우개,노트,https://media.base44.com/your-audio.mp3,LISTENING,초급,book은 책을 의미합니다.\n'
      + 'GAME-009,LISTENING_CHOICE,음성을 듣고 알맞은 뜻을 고르세요,사과,사과,바나나,포도,수박,https://media.base44.com/your-audio2.mp3,LISTENING,초급,\n',
  },
};

export default function CsvTemplateInfo() {
  const downloadTemplate = (gameCode) => {
    const tpl = TEMPLATES[gameCode];
    if (!tpl) return;
    const blob = new Blob([tpl.csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${gameCode.toLowerCase()}_template.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-3">
      <Card>
        <CardContent className="p-4 space-y-3">
          <h3 className="text-sm font-semibold">CSV 템플릿 (4개 게임)</h3>
          <p className="text-xs text-slate-500">
            각 게임별로 전용 템플릿을 다운로드하세요. 한 CSV 파일에는 하나의 game_code만 포함할 수 있습니다.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {Object.entries(TEMPLATES).map(([code, tpl]) => (
              <div key={code} className="p-3 rounded-lg border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold">{code}</p>
                    <p className="text-xs text-slate-500">{tpl.name}</p>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => downloadTemplate(code)}>
                    <Download className="w-3.5 h-3.5" /> 다운로드
                  </Button>
                </div>
                <div>
                  <p className="text-xs text-slate-500 mb-1">필수</p>
                  <div className="flex flex-wrap gap-1">
                    {tpl.required.map((c) => <Badge key={c} className="bg-red-100 text-red-700">{c}</Badge>)}
                  </div>
                </div>
                <div>
                  <p className="text-xs text-slate-500 mb-1">선택</p>
                  <div className="flex flex-wrap gap-1">
                    {tpl.optional.map((c) => <Badge key={c} variant="secondary">{c}</Badge>)}
                  </div>
                </div>
              </div>
            ))}
          </div>
          <p className="text-xs text-slate-400">academy_id, owner_type, status 등은 무시됩니다 (서버 강제).</p>
        </CardContent>
      </Card>
    </div>
  );
}