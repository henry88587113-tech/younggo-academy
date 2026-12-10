import React from 'react';
import DemoQuizRunner from './DemoQuizRunner';
import { DEMO_GAMES } from './DemoData';

export default function DemoGame02({ onFinish }) {
  return <DemoQuizRunner game={DEMO_GAMES[1]} onFinish={onFinish} />;
}