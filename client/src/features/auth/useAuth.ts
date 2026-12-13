// Hooks for the logged-in user. The ['auth', 'me'] query is the frontend's single
// source of truth for "who is logged in": route guards, the sidebar and the
// dashboard all read it, and login/register/logout update it.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getCurrentUser, login, logout, register, startDemo } from '../../api/auth';

export const currentUserQueryKey = ['auth', 'me'];

export function useCurrentUser() {
  return useQuery({
    queryKey: currentUserQueryKey,
    queryFn: getCurrentUser,
    // The user only changes through the mutations below, which update the cache
    // directly, so there is no need to refetch it in the background.
    staleTime: Infinity,
  });
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: login,
    // The response already contains the user: put it in the cache instead of
    // making another request to /me.
    onSuccess: (user) => queryClient.setQueryData(currentUserQueryKey, user),
  });
}

export function useRegister() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: register,
    onSuccess: (user) => queryClient.setQueryData(currentUserQueryKey, user),
  });
}

export function useStartDemo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: startDemo,
    // Same as logging in: the response is the (demo) user.
    onSuccess: (user) => queryClient.setQueryData(currentUserQueryKey, user),
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: logout,
    onSuccess: () => {
      // Drop every cached query, so the next person on this browser never sees
      // the previous user's data, then mark the user as logged out.
      queryClient.removeQueries();
      queryClient.setQueryData(currentUserQueryKey, null);
    },
  });
}
