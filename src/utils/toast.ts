import { toastController } from '@ionic/vue';

/** Short confirmation at the bottom (design-tokens §6.3 toast). */
export async function showToast(message: string): Promise<void> {
  const toast = await toastController.create({ message, duration: 2000, position: 'bottom', cssClass: 'scd-toast' });
  await toast.present();
}
