import { it,expect } from 'vitest';
import { createWelcomeStorage,WELCOME_KEY } from '../../src/app/storage';
it('stores only a versioned completion flag',()=>{const map=new Map<string,string>();const store=createWelcomeStorage(()=>({getItem:k=>map.get(k)??null,setItem:(k,v)=>{map.set(k,v);}}));expect(store.seen()).toBe(false);store.save();expect(store.seen()).toBe(true);expect([...map]).toEqual([[WELCOME_KEY,'1']]);});
it('handles inaccessible storage getter',()=>{const store=createWelcomeStorage(()=>{throw new Error('denied');});expect(store.seen()).toBe(false);expect(()=>store.save()).not.toThrow();});
it('handles read and write failures',()=>{const store=createWelcomeStorage(()=>({getItem(){throw Error('denied');},setItem(){throw Error('quota');}}));expect(store.seen()).toBe(false);expect(()=>store.save()).not.toThrow();});
