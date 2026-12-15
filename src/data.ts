import {
  BatteryCharging, Bluetooth, Cable, Camera, MemoryStick,
  Mic, MonitorSmartphone, Phone, Settings, Shield, Smartphone, Speaker,
  Usb, Wrench, type LucideIcon,
} from 'lucide-react'
import type { Product } from './lib/supabase'

export const categories = ['Charging', 'Audio', 'Phone protection', 'Power', 'Storage', 'Other accessories']

const photos = {
  charger: 'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&w=720&q=85',
  earbuds: 'https://images.unsplash.com/photo-1606220945770-b5b6c2c55bf1?auto=format&fit=crop&w=720&q=85',
  case: 'https://images.unsplash.com/photo-1603313011105-320f26a4f6f6?auto=format&fit=crop&w=720&q=85',
  power: 'https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?auto=format&fit=crop&w=720&q=85',
  cable: 'https://images.unsplash.com/photo-1615526675159-e248c3021d3f?auto=format&fit=crop&w=720&q=85',
  speaker: 'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?auto=format&fit=crop&w=720&q=85',
  watch: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=720&q=85',
  glass: 'https://images.unsplash.com/photo-1605236453806-6ff36851218e?auto=format&fit=crop&w=720&q=85',
}

export const products: Product[] = [
  { id: 'sample-fast-charger', name: 'Fast wall charger', category: 'Charging', price: 85, description: 'A compact everyday charger for compatible smartphones. Check device compatibility before purchase.', image: photos.charger, available: true, stock: 8, isSample: true },
  { id: 'sample-wireless-earbuds', name: 'Wireless earbuds', category: 'Audio', price: 180, description: 'Lightweight wireless listening for calls, music, and everyday use.', image: photos.earbuds, available: true, stock: 5, isSample: true },
  { id: 'sample-shockproof-case', name: 'Shockproof phone case', category: 'Phone protection', price: 65, description: 'Protective everyday case. Message us with your phone model so we can check the fit.', image: photos.case, available: true, stock: 6, isSample: true },
  { id: 'sample-power-bank', name: 'Portable power bank', category: 'Power', price: 220, description: 'Extra power for days on the move. Capacity and charging speed vary by model.', image: photos.power, available: true, stock: 4, isSample: true },
  { id: 'sample-type-cable', name: 'USB Type-C cable', category: 'Charging', price: 35, description: 'A handy replacement charging cable. Confirm connector and device compatibility.', image: photos.cable, available: true, stock: 12, isSample: true },
  { id: 'sample-bluetooth-speaker', name: 'Bluetooth speaker', category: 'Audio', price: 160, description: 'Portable wireless audio for home or travel. Ask us about available options.', image: photos.speaker, available: true, stock: 3, isSample: true },
  { id: 'sample-smart-watch', name: 'Smart watch', category: 'Other accessories', price: 260, description: 'A sample smartwatch listing. Features and compatibility vary by model.', image: photos.watch, available: true, stock: 2, isSample: true },
  { id: 'sample-screen-protector', name: 'Tempered glass protector', category: 'Phone protection', price: 45, description: 'Screen protection for selected devices. Share your phone model to check availability.', image: photos.glass, available: true, stock: 10, isSample: true },
]

export type RepairService = { id?: string; title: string; description: string; icon: LucideIcon; iconName: string; isActive?: boolean }
export const services: RepairService[] = [
  { title: 'LCD & screen replacement', description: 'Cracked, blank, or damaged displays. Tell us your phone model and what happened.', icon: MonitorSmartphone, iconName: 'MonitorSmartphone' },
  { title: 'Touchscreen replacement', description: 'Unresponsive or inaccurate touch? We can diagnose the screen and touch layer.', icon: Smartphone, iconName: 'Smartphone' },
  { title: 'Charging port repairs', description: 'Loose connections, slow charging, or a port that no longer responds.', icon: Cable, iconName: 'Wrench' },
  { title: 'Battery replacement', description: 'For phones that drain quickly, switch off unexpectedly, or struggle to hold charge.', icon: BatteryCharging, iconName: 'BatteryCharging' },
  { title: 'Power problems & dead phones', description: 'We investigate devices that will not turn on, restart, or stay powered.', icon: Phone, iconName: 'Phone' },
  { title: 'Motherboard repairs', description: 'Board-level troubleshooting for complex power, charging, and connection faults.', icon: Settings, iconName: 'Settings' },
  { title: 'Water damage diagnosis', description: 'Prompt assessment after liquid exposure helps determine what can be done next.', icon: Shield, iconName: 'ShieldCheck' },
  { title: 'Speaker repairs', description: 'Get help with muffled, quiet, distorted, or silent phone speakers.', icon: Speaker, iconName: 'Headphones' },
  { title: 'Microphone repairs', description: 'Troubleshoot call, voice note, and recording microphone issues.', icon: Mic, iconName: 'Headphones' },
  { title: 'Camera repairs', description: 'Blur, focus, camera app, or lens issues can be checked by our technicians.', icon: Camera, iconName: 'MonitorSmartphone' },
  { title: 'Network & signal problems', description: 'Help diagnosing SIM, mobile network, Wi-Fi, and signal issues.', icon: Bluetooth, iconName: 'Settings' },
  { title: 'Software installation & flashing', description: 'Software restoration and installation options for supported phone models.', icon: Usb, iconName: 'Settings' },
  { title: 'Phone unlocking', description: 'Ask about supported unlocking services and what proof of ownership is required.', icon: Phone, iconName: 'Smartphone' },
  { title: 'FRP & software troubleshooting', description: 'Software troubleshooting for eligible devices. Proof of ownership may be required.', icon: MemoryStick, iconName: 'Settings' },
  { title: 'General phone diagnostics', description: 'Not sure what is wrong? Start with a clear assessment of the symptoms.', icon: Wrench, iconName: 'Wrench' },
]
