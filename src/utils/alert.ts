import Swal from 'sweetalert2';

/** Displays a SweetAlert2 success modal on save/update actions. */
export function showSuccessAlert(title: string, text?: string) {
  return Swal.fire({
    icon: 'success',
    title,
    text,
    confirmButtonColor: '#2563eb',
    timer: 2200,
    timerProgressBar: true,
    showConfirmButton: true,
  });
}

/** Displays a SweetAlert2 error modal. */
export function showErrorAlert(title: string, text?: string) {
  return Swal.fire({
    icon: 'error',
    title,
    text,
    confirmButtonColor: '#2563eb',
  });
}
