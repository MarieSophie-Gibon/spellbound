# Notifications push et pastille de l'icône

Ce que ça fait :

- **Notifications push** : les notifications de campagne arrivent sur le téléphone, même app fermée. Le super admin reçoit aussi les nouveaux messages et les demandes de rôle rédacteur. Un appui sur la notification ouvre l'app (le lobby, ou `/admin` pour l'admin).
- **Pastille sur l'icône** : le nombre de notifications de campagne (comme la cloche) plus, pour le super admin, les messages non lus et les demandes en attente. Push et app ouverte la mettent tous les deux à jour.

Appareils : Android (Chrome, Edge, Firefox…), ordinateur, et iPhone/iPad **iOS 16.4 ou plus, uniquement une fois l'app ajoutée à l'écran d'accueil** (Safari > Partager > « Sur l'écran d'accueil »). Le service worker n'étant enregistré qu'en production, ça ne fonctionne pas avec `npm run dev`.

Chaque utilisateur active les notifications sur son appareil : menu profil > « Activer les notifications ». À la déconnexion, l'appareil est désabonné.

## Fonctionnement

```
INSERT campaign_notifications / admin_messages / role_requests
   └─ trigger push_dispatch()  ── pg_net ──▶  fonction Edge send-push
                                                 ├─ destinataires + push_subscriptions
                                                 ├─ badge_count_for(user)
                                                 └─ Web Push ──▶ public/sw.js (affiche + pastille)
```

- Migration : `supabase/migrations/20261222000000_push_notifications.sql`
- Fonction Edge : `supabase/functions/send-push/index.ts`
- App : `src/lib/pushNotifications.ts`, `src/lib/appBadge.ts`, `src/hooks/shared/useAppBadge.ts`, `src/components/layout/PushNotificationsMenuItem.tsx`

Tant que les secrets Vault ne sont pas renseignés, les triggers ne font rien : la migration peut partir en production avant le reste.

## Mise en place (une seule fois)

### 1. Générer les clés VAPID

```bash
npx web-push generate-vapid-keys
```

Garder la clé publique et la clé privée. La clé privée ne va jamais dans le code de l'app.

### 2. Appliquer la migration

```bash
supabase db push
```

### 3. Déployer la fonction Edge et ses secrets

Choisir un secret partagé long et aléatoire (par exemple `openssl rand -hex 32`), puis :

```bash
supabase secrets set \
  PUSH_WEBHOOK_SECRET=<secret partagé> \
  VAPID_PUBLIC_KEY=<clé publique> \
  VAPID_PRIVATE_KEY=<clé privée> \
  VAPID_SUBJECT=mailto:<adresse de contact>

supabase functions deploy send-push --no-verify-jwt
```

### 4. Brancher les triggers sur la fonction (Supabase Vault)

Dans l'éditeur SQL du tableau de bord Supabase :

```sql
select vault.create_secret('https://<ref-du-projet>.supabase.co/functions/v1/send-push', 'push_function_url');
select vault.create_secret('<secret partagé>', 'push_webhook_secret');
```

(Pour changer une valeur plus tard : `vault.update_secret`.)

### 5. Côté app (Vercel)

Ajouter la variable d'environnement `VITE_VAPID_PUBLIC_KEY=<clé publique>` puis redéployer. Sans elle, le bouton « Activer les notifications » n'apparaît pas.

## Vérifier

1. Sur le téléphone, ouvrir l'app installée > menu profil > « Activer les notifications » > Autoriser.
2. Fermer l'app, puis depuis un autre compte : écrire au super admin, ou ajouter une photo à l'album d'une campagne commune.
3. La notification arrive, l'icône affiche la pastille.

En cas de souci : journaux de la fonction (tableau de bord > Edge Functions > send-push > Logs) et réponses pg_net :

```sql
select id, status_code, content::text, error_msg, created from net._http_response order by created desc limit 20;
```

Un 401 veut dire que les deux secrets partagés ne sont pas identiques.
