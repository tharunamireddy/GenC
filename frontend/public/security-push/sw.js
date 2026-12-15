self.addEventListener('push',event=>{
 const {signins,findings,changes}=event.data.json();
 const body=[signins&&`Staff sign-ins: ${signins}`,findings&&`Unusual activity: ${findings}`,changes&&`Security changes: ${changes}`].filter(Boolean).join(' · ');
 event.waitUntil(self.registration.showNotification('GenC security',{body}));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil(self.clients.openWindow('/'));
});
