import React from 'react';
import DemoQuizRunner from './DemoQuizRunner';
import { DEMO_GAMES } from './DemoData';

export default function DemoGame01({ onFinish }) {
  return <DemoQuizRunner game={DEMO_GAMES[0]} onFinish={onFinish} />;
}