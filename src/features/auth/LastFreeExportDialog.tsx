import { useNavigate } from 'react-router-dom';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/components/ui/alert-dialog';
import type { AppCopy } from '../../i18n';

/**
 * Fires once, after the third free export has actually downloaded. Putting it here rather than in
 * front of the fourth attempt is the whole idea: the person is holding a working bundle and knows
 * what it is worth, which is not true of someone who has just been refused.
 */
export function LastFreeExportDialog({
  copy,
  open,
  onOpenChange
}: {
  copy: AppCopy;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const navigate = useNavigate();

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{copy.auth.gate.spentTitle}</AlertDialogTitle>
          <AlertDialogDescription>{copy.auth.gate.spentBody}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{copy.auth.gate.spentDismiss}</AlertDialogCancel>
          <AlertDialogAction onClick={() => navigate('/activate')}>{copy.auth.gate.spentCta}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
