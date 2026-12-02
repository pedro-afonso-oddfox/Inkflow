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
import { useTranslation } from "react-i18next";
import { dateLocale } from "@utils/dateLocale";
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
  const { t } = useTranslation();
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
      <TouchableOpacity accessibilityRole="button"
        testID="client-row"
        onPress={() => router.push(`/(artist)/clients/${client.clientId}/index`)}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
          backgroundColor: "#1C1A18",
          borderRadius: 14,
          padding: 14,
          borderWidth: 1,
          borderColor: "#34302B",
          marginBottom: 10,
        }}
      >
        <Avatar uri={client.clientAvatarUrl} name={client.clientName} size="md" />
        <View style={{ flex: 1 }}>
          <Text style={{ color: "#EDE6DA", fontSize: 15, fontWeight: "700" }}>
            {client.clientName}
          </Text>
          <Text style={{ color: "#A39C90", fontSize: 12 }}>{client.clientEmail}</Text>
          {client.lastSessionDate && (
            <Text style={{ color: "#8A8378", fontSize: 11, marginTop: 2 }}>
              {t("artistClients.lastSession", { date: format(client.lastSessionDate, "d MMM yyyy", { locale: dateLocale() }) })}
            </Text>
          )}
        </View>
        <View style={{ alignItems: "flex-end", gap: 6 }}>
          <Badge
            label={t("artistClients.sessionCount", { count: client.totalSessions })}
            variant="purple"
            size="sm"
          />
          {client.tags.includes("vip") && <Badge label={t("artistClients.vip")} variant="warning" size="sm" />}
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#121110" }} edges={["bottom"]}>
      <View style={{ padding: 16 }}>
        <Text accessibilityRole="header" style={{ color: "#EDE6DA", fontSize: 22, fontWeight: "800", marginBottom: 16 }}>
          {t("artistClients.title")}
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: "#1C1A18", borderRadius: 12, paddingHorizontal: 14, borderWidth: 1, borderColor: "#34302B", marginBottom: 16 }}>
          <Text style={{ marginRight: 8 }}>🔍</Text>
          <TextInput accessibilityLabel={t("artistClients.searchPlaceholder")}
            placeholder={t("artistClients.searchPlaceholder")}
            placeholderTextColor="#8A8378"
            value={search}
            onChangeText={setSearch}
            style={{ flex: 1, color: "#EDE6DA", fontSize: 15, paddingVertical: 12 }}
          />
        </View>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 20 }}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor="#F07A66" />}
        onEndReached={onEndReached}
        onEndReachedThreshold={0.3}
        ListFooterComponent={
          isFetchingNextPage
            ? <ActivityIndicator color="#E8553F" style={{ marginVertical: 16 }} />
            : null
        }
        ListEmptyComponent={
          isLoading ? null : (
            <EmptyState
              emoji="👥"
              title={t("artistClients.emptyTitle")}
              subtitle={t("artistClients.emptySubtitle")}
            />
          )
        }
        renderItem={renderClient}
      />
    </SafeAreaView>
  );
}
