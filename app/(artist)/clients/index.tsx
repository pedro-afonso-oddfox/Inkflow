/**
 * CLIENTS SCREEN — Artist CRM
 *
 * Lists all clients the artist has worked with.
 * Tapping a client opens their full record.
 */

import React, { useCallback, useEffect } from "react";
import {
  View, Text, FlatList, TouchableOpacity, TextInput, RefreshControl, ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useState, useMemo } from "react";
import { Avatar, Badge, EmptyState } from "@components/ui";
import { useAuthStore, selectArtistProfile } from "@stores/authStore";
import { useInfiniteQuery } from "@tanstack/react-query";
import { getArtistClients } from "@services/firebase/firestore";
import { queryKeys } from "@config/queryClient";
import { ClientRecord } from "@/types/models";
import { format } from "date-fns";
import { QueryDocumentSnapshot } from "firebase/firestore";

function useDebounce<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(id);
  }, [value, delayMs]);
  return debounced;
}

export default function ClientsScreen() {
  const artist = useAuthStore(selectArtistProfile);
  const [search, setSearch] = useState("");

  const {
    data,
    isLoading,
    refetch,
    isRefetching,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: queryKeys.clientRecords(artist?.id ?? ""),
    queryFn: ({ pageParam }) =>
      getArtistClients(artist!.id, pageParam as QueryDocumentSnapshot | null),
    initialPageParam: null as QueryDocumentSnapshot | null,
    getNextPageParam: (lastPage) => lastPage.hasMore ? lastPage.lastDoc : undefined,
    enabled: !!artist?.id,
  });

  const clients = data?.pages.flatMap((p) => p.data) ?? [];

  const debouncedSearch = useDebounce(search);
  const filtered = useMemo(
    () =>
      debouncedSearch
        ? clients.filter(
            (c) =>
              c.clientName.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
              c.clientEmail.toLowerCase().includes(debouncedSearch.toLowerCase())
          )
        : clients,
    [clients, debouncedSearch]
  );

  const onEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  function renderClient({ item: client }: { item: ClientRecord }) {
    return (
      <TouchableOpacity
        testID="client-row"
        onPress={() => router.push(`/(artist)/clients/${client.clientId}/index`)}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
          backgroundColor: "#1A1A1A",
          borderRadius: 14,
          padding: 14,
          borderWidth: 1,
          borderColor: "#2E2E2E",
          marginBottom: 10,
        }}
      >
        <Avatar uri={client.clientAvatarUrl} name={client.clientName} size="md" />
        <View style={{ flex: 1 }}>
          <Text style={{ color: "#FAFAFA", fontSize: 15, fontWeight: "700" }}>
            {client.clientName}
          </Text>
          <Text style={{ color: "#A3A3A3", fontSize: 12 }}>{client.clientEmail}</Text>
          {client.lastSessionDate && (
            <Text style={{ color: "#525252", fontSize: 11, marginTop: 2 }}>
              Last session: {format(client.lastSessionDate, "MMM d, yyyy")}
            </Text>
          )}
        </View>
        <View style={{ alignItems: "flex-end", gap: 6 }}>
          <Badge
            label={`${client.totalSessions} session${client.totalSessions !== 1 ? "s" : ""}`}
            variant="purple"
            size="sm"
          />
          {client.tags.includes("vip") && <Badge label="VIP" variant="warning" size="sm" />}
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#0D0D0D" }} edges={["bottom"]}>
      <View style={{ padding: 16 }}>
        <Text style={{ color: "#FAFAFA", fontSize: 22, fontWeight: "800", marginBottom: 16 }}>
          Clients
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: "#1A1A1A", borderRadius: 12, paddingHorizontal: 14, borderWidth: 1, borderColor: "#2E2E2E", marginBottom: 16 }}>
          <Text style={{ marginRight: 8 }}>🔍</Text>
          <TextInput
            placeholder="Search clients..."
            placeholderTextColor="#525252"
            value={search}
            onChangeText={setSearch}
            style={{ flex: 1, color: "#FAFAFA", fontSize: 15, paddingVertical: 12 }}
          />
        </View>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 20 }}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor="#9333ea" />}
        onEndReached={onEndReached}
        onEndReachedThreshold={0.3}
        ListFooterComponent={
          isFetchingNextPage
            ? <ActivityIndicator color="#9333ea" style={{ marginVertical: 16 }} />
            : null
        }
        ListEmptyComponent={
          isLoading ? null : (
            <EmptyState
              emoji="👥"
              title="No clients yet"
              subtitle="Clients appear here after you confirm their appointments."
            />
          )
        }
        renderItem={renderClient}
      />
    </SafeAreaView>
  );
}
