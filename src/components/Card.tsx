import React from 'react';
import { Card as CardType, Suit } from '../types';

export const Card: React.FC<{
  card: CardType;
  hidden?: boolean;
  selected?: boolean;
  onClick?: () => void;
  className?: string;
  size?: 'xs' | 'sm' | 'md';
}> = ({ card, hidden, selected, onClick, className = '', size = 'md' }) => {
  const isRed = card.suit === 'Hearts' || card.suit === 'Diamonds';

  const getSuitIcon = (suit: Suit) => {
    switch (suit) {
      case 'Hearts':
        return '♥';
      case 'Spades':
        return '♠';
      case 'Diamonds':
        return '♦';
      case 'Clubs':
        return '♣';
    }
  };

  const sizeClasses =
    size === 'xs'
      ? 'w-11 h-16 p-1 rounded-md'
      : size === 'sm'
      ? 'w-14 h-20 sm:w-16 sm:h-24 p-1 sm:p-1.5 rounded-lg'
      : 'w-14 h-20 sm:w-18 sm:h-26 md:w-20 md:h-28 p-1 sm:p-2 rounded-lg';

  const rankTextClass =
    size === 'xs' ? 'text-[10px]' : 'text-xs sm:text-sm';
  const suitTextClass =
    size === 'xs' ? 'text-lg' : 'text-xl sm:text-3xl';

  if (hidden) {
    return (
      <div
        onClick={onClick}
        className={`relative overflow-hidden ${sizeClasses} bg-indigo-800 border-2 ${
          selected
            ? 'border-yellow-400 scale-105 z-50 shadow-[0_0_15px_rgba(250,204,21,0.5)]'
            : 'border-indigo-400'
        } flex items-center justify-center card-shadow transition-all select-none ${className}`}
      >
        <div className="absolute inset-0 flex items-center justify-center opacity-55 pointer-events-none">
          <span className="text-[7px] sm:text-[8px] font-black uppercase tracking-tighter rotate-45 whitespace-nowrap text-black">
            Ramafalo Studios
          </span>
        </div>
        <div className="w-full h-full opacity-20 bg-[radial-gradient(circle,white_1px,transparent_1px)] bg-[size:10px_10px]" />
      </div>
    );
  }

  return (
    <div
      onClick={onClick}
      className={`relative overflow-hidden ${sizeClasses} bg-white border-2 ${
        selected
          ? 'border-yellow-400 scale-105 z-50 shadow-[0_0_15px_rgba(250,204,21,0.5)]'
          : 'border-gray-200'
      } flex flex-col justify-between card-shadow transition-all select-none ${className}`}
    >
      <div className="absolute inset-0 flex items-center justify-center opacity-20 pointer-events-none">
        <span className="text-[8px] sm:text-[10px] font-black uppercase tracking-widest -rotate-12 text-black whitespace-nowrap">
          Ramafalo Studios
        </span>
      </div>
      <div className={`${rankTextClass} font-bold leading-none ${isRed ? 'text-red-600' : 'text-gray-900'}`}>
        {card.rank}
      </div>
      <div className={`${suitTextClass} self-center leading-none ${isRed ? 'text-red-600' : 'text-gray-900'}`}>
        {getSuitIcon(card.suit)}
      </div>
      <div className={`${rankTextClass} font-bold leading-none self-end rotate-180 ${isRed ? 'text-red-600' : 'text-gray-900'}`}>
        {card.rank}
      </div>
    </div>
  );
};
